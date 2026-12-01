import { describe, expect, it } from 'vitest'

import lucide from '@iconify-json/lucide/icons.json'

// 虚拟模块由 vitest.config.ts 的 i18n-corpus 插件按需生成（声明见 env.d.ts）。
// 与 src/i18n/keys.spec.ts 共用同一份语料：这里只扫图标类名，不需要再读文件系统。
import corpusSource from 'virtual:i18n-corpus'

/**
 * 图标护栏（`.spec.ts`：目标级不变量，不依赖渲染）。
 *
 * 背景：UnoCSS 的 presetIcons 在没有本地 Iconify collection 时会退回 CDN 拉取；
 * 构建机离线（或 CDN 被拦）时 `i-lucide-*` 会被静默跳过，产物里只有空 <i>，
 * 密码可见性、语言/主题切换等图标按钮全部变成空白，而审计和测试都不会报错
 * （实测：加入 @iconify-json/lucide 前 dist 里 lucide 规则数为 0）。
 *
 * 这里静态扫源码里的 `i-<collection>-<name>` 类名，逐个核对本地 collection：
 * 1) collection 必须是已安装的 lucide（其它 collection 需要先加依赖，不能靠 CDN 兜底）；
 * 2) 图标名必须存在于该 collection（拼错会得到一个不渲染的空白图标）。
 */
const corpus = corpusSource as Record<string, string>

const COLLECTION = 'lucide'
const collection = lucide as { icons: Record<string, unknown>; aliases?: Record<string, unknown> }

/** 源码里所有 i-<collection>-<name> 图标类名（含 :class 三元里的字符串字面量） */
function usedIcons(): Map<string, string[]> {
  const byName = new Map<string, string[]>()
  for (const [file, text] of Object.entries(corpus)) {
    if (file.endsWith('.test.ts') || file.endsWith('.spec.ts')) continue
    for (const m of text.matchAll(/\bi-([a-z0-9]+)-([a-z0-9]+(?:-[a-z0-9]+)*)\b/g)) {
      const name = `${m[1]}-${m[2]}`
      byName.set(name, [...(byName.get(name) ?? []), file])
    }
  }
  return byName
}

describe('UnoCSS 图标', () => {
  it('源码里的图标类名全部来自已安装的 lucide collection', () => {
    const foreign = [...usedIcons().keys()].filter((n) => !n.startsWith(`${COLLECTION}-`))
    // 空数组即通过；失败信息里给出需要补装 collection 的图标名
    expect(foreign).toEqual([])
  })

  it('每个图标名在 @iconify-json/lucide 里都存在', () => {
    const available = new Set([
      ...Object.keys(collection.icons),
      ...Object.keys(collection.aliases ?? {}),
    ])
    const missing: string[] = []
    for (const [name, files] of usedIcons()) {
      const iconName = name.slice(COLLECTION.length + 1)
      if (!available.has(iconName)) missing.push(`${name} (${files.join(', ')})`)
    }
    expect(missing).toEqual([])
  })

  it('scans real source (empty corpus must not pass vacuously)', () => {
    // 下限取本仓实测值：14 个不重复图标名（grep -rhoE 'i-lucide-[a-z-]+' src）。
    // 低于它说明语料没扫到 SFC 或图标类名被改成了别的写法，护栏会静默失效。
    expect(usedIcons().size).toBeGreaterThanOrEqual(14)
  })
})

/* ==========================================================================
 * Hard-coded Chinese guard
 *
 * ui-audit.js (hardcodedCjkInTemplates) only scans SFC <template> blocks and requires
 * >= 2 CJK lines per block (to avoid single-line comment false positives). Measured
 * gaps in this snapshot: multi-line HTML comments (UiSelect had a 3-line one) and
 * comments inside <style>.
 *
 * Stricter rule here, same spirit as the tool: no CJK character in any <template> or
 * <style> line of an SFC. UI copy lives in i18n dictionaries (i18n/keys.spec.ts checks
 * the keys exist); comments are English. Chinese comments inside <script> are the
 * project convention (never reach the DOM) and are out of scope.
 * ========================================================================== */

const CJK = /[\u4e00-\u9fff\u3400-\u4dbf]/

/** Lines of the first <tag>...</tag> block (line indexes are relative, not file-accurate) */
function segment(file: string, text: string, tag: 'template' | 'style'): string[] | null {
  if (!file.endsWith('.vue')) return null
  const m = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`).exec(text)
  return m?.[1]?.split(/\r?\n/) ?? null
}

function cjkHits(files: [string, string][]): string[] {
  const hits: string[] = []
  for (const [file, text] of files) {
    if (file.startsWith('i18n/') || /\.(test|spec)\.ts$/.test(file)) continue
    for (const tag of ['template', 'style'] as const) {
      const lines = segment(file, text, tag)
      lines?.forEach((line, i) => {
        if (CJK.test(line)) hits.push(`${file} [${tag}] ${i + 1}: ${line.trim()}`)
      })
    }
  }
  return hits
}

describe('Hard-coded Chinese', () => {
  it('template and style blocks of SFCs contain no CJK characters', () => {
    expect(cjkHits(Object.entries(corpus))).toEqual([])
  })

  it('scans real source (empty corpus must not pass vacuously)', () => {
    let templates = 0
    for (const [file, text] of Object.entries(corpus)) {
      if (file.endsWith('.vue') && segment(file, text, 'template') !== null) templates += 1
    }
    // Measured: 46 SFCs in src (python -I walk of src counting *.vue)
    expect(templates).toBeGreaterThanOrEqual(40)
  })

  it('self-test: CJK copy and CJK comments are both detected', () => {
    expect(cjkHits([['x.vue', '<template><p>\u4fdd\u5b58</p></template>']])).toHaveLength(1)
    expect(cjkHits([['x.vue', '<template><div /><!-- \u6ce8\u91ca --></div></template>']])).toHaveLength(1)
    expect(cjkHits([['x.vue', '<style>.a { color: red; } /* \u8bf4\u660e */</style>']])).toHaveLength(1)
    expect(
      cjkHits([['x.vue', '<script setup>// \u4e2d\u6587\u6ce8\u91ca</script><template><p>OK</p></template>']]),
    ).toEqual([])
  })
})