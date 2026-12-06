// 强更清单验签回归（纯逻辑，不需要 Android）
//
// 跑法：node --import ./tests/lxsp/hook.mjs tests/update/run.mjs
//
// 这里守的是三件事：
//   1. 规范化串 JS 版（scripts/update-manifest-canon.js）与 TS 版逐字节一致 —— 漂了客户端全体验签失败
//   2. 管理端用 node crypto 签 → 客户端纯 JS RSA 能验过（真链路）
//   3. 篡改任意一个字段 / 换密钥 / 截断签名，都必须验不过（fail-closed）
import crypto from 'node:crypto'
import { createRequire } from 'node:module'

import { canonicalManifestPayload, verifyUpdateManifest } from '@/core/updateSignature'
import { rsaVerify } from '@/utils/rsa'
import { sha256 } from '@/utils/sha256'

const require = createRequire(import.meta.url)
const { canonicalManifestPayload: canonicalCjs } = require('../../scripts/update-manifest-canon.js')

const suites = []

const t = {
  suite(name, fn) { suites.push({ name, fn }) },
  ok(value, label) { if (!value) throw new Error(`断言失败: ${label ?? ''}`) },
  eq(actual, expected, label) {
    const a = JSON.stringify(actual)
    const b = JSON.stringify(expected)
    if (a !== b) throw new Error(`${label ?? ''}\n  期望: ${b}\n  实际: ${a}`)
  },
}

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })
const jwk = publicKey.export({ format: 'jwk' })
// rsaVerify 收的是 hex 模数/指数，jwk 给的是 base64url
const jwkHex = { e: Buffer.from(jwk.e, 'base64url').toString('hex'), n: Buffer.from(jwk.n, 'base64url').toString('hex') }

const sign = (payload) => crypto.sign('sha256', Buffer.from(payload, 'utf8'), privateKey).toString('hex')

const manifest = {
  minSupportedVersion: '1.9-Aurora-84',
  minVersionCode: 89,
  latestVersion: '1.9-Aurora-84',
  versionCode: 89,
  downloadUrl: 'https://github.com/Yieyuqwqs/Yieyu-music-lxsp/releases/download/v1.9-Aurora-84/x.apk',
  message: '修复：\n1. 明文流量\n2. token 回退',
}

t.suite('规范化串：JS 脚本与客户端实现逐字节一致', () => {
  const samples = [
    manifest,
    { ...manifest, message: undefined },
    { ...manifest, minVersionCode: '89' },
    { ...manifest, downloadUrl: undefined, message: '' },
    {},
  ]
  for (const sample of samples) {
    t.eq(canonicalManifestPayload(sample), canonicalCjs(sample), 'JS/TS 规范化串不一致：' + JSON.stringify(sample).slice(0, 80))
  }
})

t.suite('sha256：纯 JS 实现与 node crypto 一致', () => {
  for (const text of ['', 'abc', '强更清单 · Yieyu', 'a'.repeat(5000)]) {
    t.eq(sha256(text), crypto.createHash('sha256').update(text, 'utf8').digest('hex'), 'sha256 不一致：' + text.slice(0, 20))
  }
})

t.suite('验签：真签名通过，任意篡改失败', () => {
  const payload = canonicalManifestPayload(manifest)
  const sig = sign(payload)

  t.ok(rsaVerify(jwkHex, payload, sig), '合法签名必须通过')
  t.ok(!rsaVerify(jwkHex, payload + 'x', sig), '改报文必须失败')
  t.ok(!rsaVerify(jwkHex, payload, sig.slice(0, 200)), '截断签名必须失败')
  t.ok(!rsaVerify(jwkHex, payload, sig.replace(/^../, '00')), '改签名前缀必须失败')

  // 换一对密钥：签出来的东西不能被原公钥验过
  const other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })
  const otherSig = crypto.sign('sha256', Buffer.from(payload, 'utf8'), other.privateKey).toString('hex')
  t.ok(!rsaVerify(jwkHex, payload, otherSig), '别的私钥签的必须失败')

  // 小写/大写 hex 都要能验（客户端会 trim + toLowerCase）
  t.ok(rsaVerify(jwkHex, payload, sig.toUpperCase()), '大写 hex 也应接受')
})

t.suite('verifyUpdateManifest：缺签名/前缀不对/公钥缺失都拒绝', () => {
  const payload = canonicalManifestPayload(manifest)
  const sig = sign(payload)
  // 仓库里配置的是真实公钥，这里只验「结构性拒绝」，不指望它验过测试密钥
  t.ok(verifyUpdateManifest(manifest, undefined) === false, '无签名必须拒绝')
  t.ok(verifyUpdateManifest(manifest, '') === false, '空签名必须拒绝')
  t.ok(verifyUpdateManifest(manifest, 'zzzz') === false, '非 hex 必须拒绝')
  t.ok(verifyUpdateManifest({ ...manifest, downloadUrl: 'https://evil.example/x.apk' }, sig) === false, '非官方前缀必须拒绝')
  t.ok(verifyUpdateManifest({ ...manifest, downloadUrl: undefined }, sig) === false, '无下载地址必须拒绝')
})

let failed = 0
for (const suite of suites) {
  try {
    await suite.fn()
    console.log(`  ✓ ${suite.name}`)
  } catch (error) {
    failed++
    console.error(`  ✗ ${suite.name}\n    ${String(error?.message ?? error)}`)
  }
}
console.log(failed ? `\n${failed} 个用例失败` : '\n全部通过')
process.exit(failed ? 1 : 0)
