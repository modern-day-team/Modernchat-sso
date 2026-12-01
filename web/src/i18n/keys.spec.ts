import { describe, expect, it } from 'vitest'

// 虚拟模块由 vitest.config.ts 的 i18n-corpus 插件按需生成（声明见 env.d.ts）
import corpusSource from 'virtual:i18n-corpus'

import enUS from './en-US'
import zhCN from './zh-CN'

/**
 * 词条完整性护栏（`.spec.ts`：行为测试 `*.test.ts` 之外的目标级不变量）。
 *
 * 背景：上一轮删词条时漏改了 6 处调用，运行时直接显示成 `admin.title` 这样的键名；
 * 页面测试都用 en 渲染又没断言标题文字，所以没被抓住。这里静态扫源码：
 * 1) 所有 `t('a.b')` 字面量键在 en-US / zh-CN 里都取得到非空字符串；
 * 2) 两份词条键集合一致（只许键值不同，不许缺键）；
 * 3) 校验函数（validation*.ts）返回的 `'auth.x'` 键——它们经 useFieldErrors.message()
 *    间接 t()，不写 `t('...')` 字面量——同样必须存在。
 *    背景：删词条时漏掉 validateCode 的 'auth.emailCodeRequired'，页面会渲染原文键名。
 *
 * 源码原文来自虚拟模块 virtual:i18n-corpus（由 vitest.config.ts 扫描 src/ 生成），
 * 用例只做纯文本断言，不碰文件系统。
 */
const corpus = corpusSource as Record<string, string>

function flatKeys(obj: unknown, prefix = ''): string[] {
  if (obj === null || typeof obj !== 'object') return [prefix]
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
    flatKeys(v, prefix ? `${prefix}.${k}` : k),
  )
}

function lookup(obj: unknown, key: string): unknown {
  return key
    .split('.')
    .reduce<unknown>(
      (acc, seg) =>
        acc !== null && typeof acc === 'object' ? (acc as Record<string, unknown>)[seg] : undefined,
      obj,
    )
}

/** 源码里所有静态键调用（`t('x')` / `$t('x')`），值为调用点文件 */
function usedKeys(): Map<string, string[]> {
  const byKey = new Map<string, string[]>()
  for (const [file, text] of Object.entries(corpus)) {
    if (file.includes('/i18n/') || file.endsWith('.test.ts') || file.endsWith('.spec.ts')) continue
    for (const m of text.matchAll(/(?<![\w.])\$?t\(\s*'([a-zA-Z0-9_.]+)'/g)) {
      const key = m[1] as string
      byKey.set(key, [...(byKey.get(key) ?? []), file])
    }
  }
  return byKey
}

/**
 * 校验函数返回的键：`composables/*validation*.ts` 里所有
 * `return 'a.b'` 与三元分支 `? 'a.b' : ''`。
 * 这些键在模板里经 `errors.x` → t(errors.x) 渲染，护栏须覆盖。
 */
function validatorKeys(): Map<string, string[]> {
  const byKey = new Map<string, string[]>()
  for (const [file, text] of Object.entries(corpus)) {
    if (!/^composables\/[a-z]*validation[a-z]*\.ts$/.test(file)) continue
    for (const m of text.matchAll(/\breturn\s+'([a-z][a-zA-Z0-9]*(?:\.[a-zA-Z0-9]+)+)'/g)) {
      const key = m[1] as string
      byKey.set(key, [...(byKey.get(key) ?? []), file])
    }
    for (const m of text.matchAll(/\?\s*'([a-z][a-zA-Z0-9]*(?:\.[a-zA-Z0-9]+)+)'\s*:\s*''/g)) {
      const key = m[1] as string
      byKey.set(key, [...(byKey.get(key) ?? []), file])
    }
  }
  return byKey
}

describe('i18n 词条完整性', () => {
  it('源码里调用的每个静态键在两种语言里都有值', () => {
    const missing: string[] = []
    for (const [key, files] of usedKeys()) {
      for (const messages of [enUS, zhCN]) {
        const value = lookup(messages, key)
        if (typeof value !== 'string' || value.length === 0)
          missing.push(`${key} (${files.join(', ')})`)
      }
    }
    expect(missing).toEqual([])
  })

  it('校验函数返回的每个键在两种语言里都有值', () => {
    const keys = validatorKeys()
    // 防空跑：validation.ts 目前至少返回 10 个不同的键
    expect(keys.size).toBeGreaterThanOrEqual(10)
    const missing: string[] = []
    for (const [key, files] of keys) {
      for (const messages of [enUS, zhCN]) {
        const value = lookup(messages, key)
        if (typeof value !== 'string' || value.length === 0)
          missing.push(`${key} (${files.join(', ')})`)
      }
    }
    expect(missing).toEqual([])
  })

  it('en-US 与 zh-CN 键集合一致', () => {
    const en = new Set(flatKeys(enUS))
    const zh = new Set(flatKeys(zhCN))
    expect([...en].filter((k) => !zh.has(k))).toEqual([])
    expect([...zh].filter((k) => !en.has(k))).toEqual([])
  })

  it('扫描到的是真实源码（防止语料为空导致空跑通过）', () => {
    expect(usedKeys().size).toBeGreaterThan(100)
  })
})
