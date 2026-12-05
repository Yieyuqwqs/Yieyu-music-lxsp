// 强更清单（update.json）的验签公钥 —— 可公开，打不进任何秘密。
//
// 私钥只在发布脚本 / CI Secret 里（UPDATE_SIGNING_KEY_B64），永不进仓库、永不进 APK。
// 生成一对新的：node scripts/gen-update-key.js   （它会直接改写本文件）
//
// null = 未配置：
//   客户端会拒绝一切清单（fail-closed），强更功能等于关闭。
//   这是有意的 —— 宁可没有强更，也不接受一份能被中间人改写的清单。
//   老版本客户端不认 signature 字段，所以签名可以先行上线，不打断存量用户。
export const UPDATE_PUBLIC_KEY: { e: string, n: string } | null = null
