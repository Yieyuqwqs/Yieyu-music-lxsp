#!/usr/bin/env node
// 给 update.json 加 RSA 签名
//
//   UPDATE_SIGNING_KEY_B64=... node scripts/sign-update-manifest.js [update.json]
//
// 私钥来自 GitHub Secret（base64 后的 JSON：{"e","n","d"} 全为 hex）。
// 签名算法与客户端 src/utils/rsa.js 一致：RSA-2048 / PKCS#1 v1.5 / SHA-256，输出 hex。
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { canonicalManifestPayload } = require('./update-manifest-canon')


const loadKey = () => {
  const b64 = process.env.UPDATE_SIGNING_KEY_B64
  if (!b64) throw new Error('缺少 UPDATE_SIGNING_KEY_B64（私钥必须由 Secret 注入）')
  const raw = Buffer.from(b64, 'base64').toString('utf8').trim()
  if (raw.startsWith('-----BEGIN')) return crypto.createPrivateKey({ key: raw, format: 'pem' })
  // 兼容早期 {e,n,d} hex 形态
  const kp = JSON.parse(raw)
  if (!kp.n || !kp.d) throw new Error('密钥数据不完整')
  const b64url = (hex) => Buffer.from(String(hex), 'hex').toString('base64url')
  return crypto.createPrivateKey({
    key: { kty: 'RSA', n: b64url(kp.n), e: b64url(kp.e), d: b64url(kp.d) },
    format: 'jwk',
  })
}

const signManifest = (manifest, privateKey) => {
  const payload = canonicalManifestPayload(manifest)
  return crypto.sign('sha256', Buffer.from(payload, 'utf8'), {
    key: privateKey,
    padding: crypto.constants.RSA_PKCS1_PADDING,
  }).toString('hex')
}

const main = () => {
  const file = process.argv[2] || path.join(__dirname, '..', 'update.json')
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
  delete manifest.signature
  const key = loadKey()
  manifest.signature = signManifest(manifest, key)

  // 自检：用派生的公钥验一遍，防止格式/编码错位
  const payload = canonicalManifestPayload(manifest)
  const ok = crypto.verify('sha256', Buffer.from(payload, 'utf8'),
    { key: crypto.createPublicKey(key), padding: crypto.constants.RSA_PKCS1_PADDING },
    Buffer.from(manifest.signature, 'hex'))
  if (!ok) throw new Error('自检失败：签出来的签名验不过')

  fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n')
  process.stderr.write(`✅ 已签名 ${path.basename(file)}（${manifest.latestVersion} / ${manifest.versionCode}）\n`)
}

module.exports = { signManifest, loadKey }
if (require.main === module) {
  try { main() } catch (err) { console.error('❌ ' + (err?.message ?? err)); process.exit(1) }
}
