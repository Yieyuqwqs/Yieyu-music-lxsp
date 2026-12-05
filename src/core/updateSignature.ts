// 强更清单签名校验
//
// 清单必须带 signature（RSA-2048 PKCS#1 v1.5 + SHA-256，hex，由私钥签发）。
// 规范化串由 scripts/update-manifest-canon.js 与这里**同步**实现：
//
//   YIEYU-UPDATE|v1|min=<minSupportedVersion>|minCode=<minVersionCode>|latest=<latestVersion>|
//   latestCode=<versionCode>|url=<downloadUrl>|msgsha=<sha256(message)>
//
// 任一处不一致 → 验签失败 → 整份清单作废（换下一个源 / 走断网兜底），绝不降级接受。
import { sha256 } from '@/utils/sha256'
import { rsaVerify } from '@/utils/rsa'
import { UPDATE_PUBLIC_KEY } from '@/config/updateKey'
import { UPDATE_DOWNLOAD_PREFIX } from '@/config/updateGuard'

export interface SignedManifest {
  minSupportedVersion?: string
  minVersionCode?: number
  latestVersion?: string
  versionCode?: number
  downloadUrl?: string
  message?: string
}

const str = (value: unknown) => String(value ?? '')
const int = (value: unknown) => Math.floor(Number(value) || 0)

/** 待签名的规范化串（改动必须同步 scripts/update-manifest-canon.js） */
export const canonicalManifestPayload = (info: SignedManifest) => [
  'YIEYU-UPDATE',
  'v1',
  `min=${str(info?.minSupportedVersion)}`,
  `minCode=${int(info?.minVersionCode)}`,
  `latest=${str(info?.latestVersion)}`,
  `latestCode=${int(info?.versionCode)}`,
  `url=${str(info?.downloadUrl)}`,
  `msgsha=${sha256(str(info?.message))}`,
].join('|')

/**
 * 校验清单签名。
 * @returns true 仅当：公钥已配置 + downloadUrl 在白名单内 + 签名有效
 */
export const verifyUpdateManifest = (info: SignedManifest, signature: unknown): boolean => {
  if (!UPDATE_PUBLIC_KEY) return false
  if (typeof signature !== 'string') return false
  const sig = signature.trim().toLowerCase()
  if (!/^[0-9a-f]{256,2048}$/.test(sig)) return false
  // 下载地址只允许固定前缀：即使私钥泄露，也只能把用户导向官方 Release 页
  if (!str(info?.downloadUrl).startsWith(UPDATE_DOWNLOAD_PREFIX)) return false
  return rsaVerify(UPDATE_PUBLIC_KEY, canonicalManifestPayload(info), sig)
}
