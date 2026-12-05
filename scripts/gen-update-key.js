#!/usr/bin/env node
// 生成强更清单签名密钥对（一次性操作）
//
//   node scripts/gen-update-key.js
//
// 输出：
//   1) 直接改写 src/config/updateKey.ts（只含公钥，可提交）
//   2) stdout 打印 UPDATE_SIGNING_KEY_B64 → 存进 GitHub Secret（PKCS#8 PEM 的 base64，绝不提交）
//
// 注意：换密钥后必须重新发一版客户端，否则老客户端验不过新清单。
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicExponent: 0x10001,
})

const toHex = (buf) => Buffer.from(buf).toString('hex')
const pub = publicKey.export({ format: 'jwk' })
const nHex = toHex(Buffer.from(pub.n, 'base64url'))
const eHex = toHex(Buffer.from(pub.e, 'base64url'))

const content = `// 强更清单（update.json）的验签公钥 —— 可公开，打不进任何秘密。
//
// 私钥只在发布脚本 / CI Secret 里（UPDATE_SIGNING_KEY_B64），永不进仓库、永不进 APK。
// 生成一对新的：node scripts/gen-update-key.js
//
// null = 未配置：
//   客户端会拒绝一切清单（fail-closed），强更功能等于关闭。
export const UPDATE_PUBLIC_KEY: { e: string, n: string } | null = {
  e: '${eHex}',
  n: '${nHex}',
}
`
const out = path.join(__dirname, '..', 'src', 'config', 'updateKey.ts')
fs.writeFileSync(out, content)

const pem = privateKey.export({ type: 'pkcs8', format: 'pem' })
const secretB64 = Buffer.from(pem, 'utf8').toString('base64')
process.stdout.write('\n✅ 公钥已写入 ' + out + '\n')
process.stdout.write('⚠️  把下面这一整行存进 GitHub Secret 名 UPDATE_SIGNING_KEY_B64（只出现这一次）：\n\n')
process.stdout.write(secretB64 + '\n\n')
