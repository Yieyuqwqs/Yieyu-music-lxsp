#!/usr/bin/env node
// 强更清单的规范化串（签名/验签的唯一真源）
//
// ⚠️ 必须与 src/core/updateSignature.ts 的 canonicalManifestPayload 逐字节一致，
//    改动这里就要同步改那边，否则客户端全部验签失败（这是 fail-closed，不会放行假清单）。
//
// 格式：
//   YIEYU-UPDATE|v1|min=<minSupportedVersion>|minCode=<minVersionCode>|latest=<latestVersion>|
//   latestCode=<versionCode>|url=<downloadUrl>|msgsha=<sha256(message)>
const crypto = require('crypto')

const str = (value) => String(value ?? '')
const int = (value) => Math.floor(Number(value) || 0)

const canonicalManifestPayload = (info) => [
  'YIEYU-UPDATE',
  'v1',
  `min=${str(info?.minSupportedVersion)}`,
  `minCode=${int(info?.minVersionCode)}`,
  `latest=${str(info?.latestVersion)}`,
  `latestCode=${int(info?.versionCode)}`,
  `url=${str(info?.downloadUrl)}`,
  `msgsha=${crypto.createHash('sha256').update(str(info?.message), 'utf8').digest('hex')}`,
].join('|')

module.exports = { canonicalManifestPayload }
