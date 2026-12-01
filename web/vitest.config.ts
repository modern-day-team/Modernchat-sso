import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

const SRC = fileURLToPath(new URL('./src', import.meta.url))

/**
 * vitest 独立配置（不 merge vite.config.ts：SSO 仓的 vite define 里只有版本号，
 * 但 vitest 的 define 要额外带语料，合并反而容易互相覆盖）。
 * 这里只声明用例需要的最小插件集：Vue SFC 编译。
 *
 * 给 i18n 护栏用例（src/i18n/keys.spec.ts）提供 src/ 下全部源码原文：
 * 「文件名 → 原文」的子集，键是相对路径（用 / 分隔）。
 * - 只有这个用例读它（静态路径，tree-shaking 会剔除）；
 * - vue-tsc 不在这个工程里模块解析（见 tsconfig.app.json 的 exclude），
 *   所以 app 工程不需要 node 类型，也不让 fs 进前端类型环境。
 */
const CORPUS_VIRTUAL = 'virtual:i18n-corpus'

function readCorpus(dir: string, out: Record<string, string> = {}): Record<string, string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      readCorpus(full, out)
    } else if (/\.(ts|vue)$/.test(entry.name)) {
      out[relative(SRC, full).split(sep).join('/')] = readFileSync(full, 'utf8')
    }
  }
  return out
}

export default defineConfig({
  resolve: {
    alias: {
      '@': SRC,
    },
  },
  plugins: [
    vue(),
    {
      name: 'i18n-corpus',
      resolveId: (id) => (id === CORPUS_VIRTUAL ? '\0' + CORPUS_VIRTUAL : null),
      load: (id) =>
        id === '\0' + CORPUS_VIRTUAL
          ? `export default ${JSON.stringify(readCorpus(SRC))}`
          : null,
    },
  ],
})