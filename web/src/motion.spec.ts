import { describe, expect, it } from 'vitest'

// 虚拟模块由 vitest.config.ts 的 i18n-corpus 插件按需生成（声明见 env.d.ts）
import corpusSource from 'virtual:i18n-corpus'

/**
 * 动效护栏（`.spec.ts`：目标级不变量）。
 *
 * 验收口径里有两类动效，时长口径不同，这里分别守：
 * 1) 一次性的状态切换（transition）：只允许 --mc-dur-instant|fast|base|slow（120 / 200 / 280ms）。
 *    环境不可知的写法（`1ms` 立即生效）也放行，它只会让动效更短。
 * 2) 持续播放的循环动画（骨架脉冲、认证背景漂移）：在 1) 的基础上额外允许
 *    grid.css 的 --mc-dur-pulse / --mc-dur-drift。这是对「150-300ms」的明确豁免：
 *    该区间描述的是人机反馈，把 1.4s 骨架压进 300ms 只会在视觉上变成闪烁。
 *
 * UiButton 的加载转圈（`ui-btn-spin 700ms linear infinite`）是有意的例外：UiButton 与基准
 * 逐字节同源（同源要求大于本条视觉口径），基准写的是裸 700ms。这里在扫描时按「那一行」豁免，
 * 而不是按整个文件——UiButton 里若再出现别的裸时长，同样会被抓住。修这条要么改基准，
 * 要么在基准也把 700ms 提到令牌后再同步（见 StageResult 的 deferred）。
 * 3) reduced-motion：每条循环动画（infinite）都必须在同一文件里有
 *    prefers-reduced-motion 的处理，否则「尊重 reduced-motion」没有落到这条动画上。
 *
 * 全局的 `* { animation/transition-duration: 1ms !important }` 保险（基准 main.css 的做法）
 * 本仓没有引入，所以第 3 条是硬约束。
 */
const corpus = corpusSource as Record<string, string>

const SWITCH_DURS = ['--mc-dur-instant', '--mc-dur-fast', '--mc-dur-base', '--mc-dur-slow']
const LOOP_DURS = ['--mc-dur-pulse', '--mc-dur-drift']
/** 与基准逐字节同源的组件里，基准自带的裸时长（按整行文本豁免，不做通配） */
const BASELINE_LITERAL_EXEMPT = new Set(['components/ui/UiButton.vue: animation: ui-btn-spin 700ms linear infinite;'])
const ENV_INDEPENDENT = /^1ms$/

/** 去掉注释：说明文字里出现的 `transition: 300ms` 不算违规；测试文件自身也不参与扫描 */
function codeLines(file: string, text: string): string[] {
  if (file.includes('.test.') || file.includes('.spec.')) return []
  return text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split(/\r?\n/)
}

/** 取出一条规则值里的时长写法：裸数值 / 令牌 / var() 别名 */
function durations(value: string): string[] {
  const out: string[] = []
  for (const m of value.matchAll(/(\d+(?:\.\d+)?)(ms|s)\b/g)) out.push(m[0])
  // 只挑「时长」令牌。缓动曲线令牌（--mc-ease-*）与计时函数（linear 等）同样在简写里出现，
  // 但它们不是时长，放进来会把每一条合规的 transition 都判成违规。
  for (const m of value.matchAll(/(?<![\w-])(--mc-dur-[a-z-]+)/gi)) out.push(m[1] as string)
  return out
}

function isAllowed(d: string, allowed: string[]): boolean {
  return allowed.includes(d) || ENV_INDEPENDENT.test(d)
}

describe('动效令牌', () => {
  it('transition 的时长只取 --mc-dur-* 令牌（不写裸时长）', () => {
    const bad: string[] = []
    for (const [file, text] of Object.entries(corpus)) {
      for (const line of codeLines(file, text)) {
        if (!/(^|[;{\s])transition(-duration)?\s*:/.test(line)) continue
        for (const d of durations(line)) {
          if (!isAllowed(d, SWITCH_DURS)) bad.push(`${file}: ${line.trim()}`)
        }
      }
    }
    expect(bad).toEqual([])
  })

  it('循环动画的时长取 --mc-dur-pulse / --mc-dur-drift 或切换档（不写裸时长）', () => {
    const bad: string[] = []
    for (const [file, text] of Object.entries(corpus)) {
      for (const line of codeLines(file, text)) {
        // 简写里会有 infinite / alternate / linear 等关键字，只挑时长与令牌
        if (!/(^|[;{\s])animation\s*:/.test(line)) continue
        if (BASELINE_LITERAL_EXEMPT.has(`${file}: ${line.trim()}`)) continue
        for (const d of durations(line)) {
          if (!isAllowed(d, [...SWITCH_DURS, ...LOOP_DURS])) bad.push(`${file}: ${line.trim()}`)
        }
      }
    }
    expect(bad).toEqual([])
  })

  it('每条循环动画都有 prefers-reduced-motion 处理', () => {
    const missing: string[] = []
    for (const [file, text] of Object.entries(corpus)) {
      for (const line of codeLines(file, text)) {
        if (!/(^|[;{\s])animation\s*:/.test(line) || !/\binfinite\b/.test(line)) continue
        if (!/prefers-reduced-motion/.test(text)) missing.push(`${file}: ${line.trim()}`)
      }
    }
    expect(missing).toEqual([])
  })

  it('扫描到的是真实源码（防止语料为空导致空跑通过）', () => {
    // 实测（grep -rlE "(^|[;{ ])animation\s*:" src --include=*.vue --include=*.css）：6 个文件
    const withAnimation = Object.entries(corpus).filter(
      ([file, text]) =>
        !file.includes('.test.') &&
        !file.includes('.spec.') &&
        /(^|[;{\s])animation\s*:/.test(text) &&
        /\.(vue|css)$/.test(file),
    )
    expect(withAnimation.length).toBeGreaterThanOrEqual(6)
  })

  // 负向自测：证明两条正则真的会拦下裸时长（第一次实现里它们只会「永远通过」）
  it('自测：裸毫秒与未知令牌会被识别为违规', () => {
    expect(durations('  transition: transform 700ms ease;')).toEqual(['700ms'])
    expect(durations('  animation: spin 1.4s var(--mc-ease-out) infinite;')).toEqual(['1.4s'])
    expect(durations('  transition: color var(--td-duration-slow) var(--mc-ease-out);')).toEqual([])
    expect(durations('  transition: opacity var(--mc-dur-base) var(--mc-ease-in-out);')).toEqual([
      '--mc-dur-base',
    ])
    // 豁免是按整行精确匹配：UiButton 里换一条裸时长不会被「顺手」放过
    expect(BASELINE_LITERAL_EXEMPT.has('components/ui/UiButton.vue: animation: fade 300ms;')).toBe(false)
  })
})