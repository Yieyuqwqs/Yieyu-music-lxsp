// 强更清单（update.json）的验签公钥 —— 可公开，打不进任何秘密。
//
// 私钥只在发布脚本 / CI Secret 里（UPDATE_SIGNING_KEY_B64），永不进仓库、永不进 APK。
// 生成一对新的：node scripts/gen-update-key.js
//
// null = 未配置：
//   客户端会拒绝一切清单（fail-closed），强更功能等于关闭。
export const UPDATE_PUBLIC_KEY: { e: string, n: string } | null = {
  e: '010001',
  n: 'e1740919a0fc1dcf41de23c12f52f3a49886c0c0fff5f37693de45f0adabf5e28cfd93789eda1fd2c693cf2f3418d344dcdad93d1f3578606ae87260fae3f0fca6231732e02f79c76bd4fc5d711cdf3e296bd819985d7e83946228970acf33bee9aa25c483000ff0e3973d70d68cf54a8c2d3400e06171d2240f6a26a07af5610dca7089513c13cf6e3e22e413dd926369d643a12bcf7f7a411302195e393ed874294f5c16d46d7768796461cfffc1f83452a87ce245b437f26659d754fba222da61e9b61adc016c2253e9f88a56b9de687af0cf98571a858e9b2a0bedd4ac38dcdb2dabc7874604470171bd9f5dffa885652be3983e2180588eaeb906ac3965',
}
