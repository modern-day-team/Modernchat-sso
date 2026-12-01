/// <reference types="vite/client" />

// 由 vite.config.ts 的 define 注入（前端版本号，供共享的 api/client.ts 上报 X-Client-Version）
declare const __WEB_VERSION__: string

// vitest.config.ts 的 i18n-corpus 插件生成的虚拟模块（src/i18n/keys.spec.ts 用）：
// 「src 相对路径 → 源码原文」
declare module 'virtual:i18n-corpus' {
  const corpus: Record<string, string>
  export default corpus
}
