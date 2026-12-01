import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'

import { CODE_COOLDOWN_DEFAULT, CODE_COOLDOWN_MAX, normalizeCooldown, useEmailCode } from './useEmailCode'

/** 在 effectScope 里跑组合式函数：组件卸载时清理定时器的用例需要真实 scope */
function withScope<T>(fn: () => T): T {
  const scope = effectScope()
  const out = scope.run(fn) as T
  scope.stop()
  return out
}

afterEach(() => {
  vi.useRealTimers()
})

describe('normalizeCooldown', () => {
  it('正常值原样返回，上限 600、下限 1', () => {
    expect(normalizeCooldown(60)).toBe(60)
    expect(normalizeCooldown(3.9)).toBe(3)
    expect(normalizeCooldown(0)).toBe(CODE_COOLDOWN_DEFAULT)
    expect(normalizeCooldown(-5)).toBe(CODE_COOLDOWN_DEFAULT)
    expect(normalizeCooldown(99999)).toBe(CODE_COOLDOWN_MAX)
  })

  it('非数值 / undefined / NaN 退回默认 60', () => {
    expect(normalizeCooldown(undefined)).toBe(CODE_COOLDOWN_DEFAULT)
    expect(normalizeCooldown('abc')).toBe(CODE_COOLDOWN_DEFAULT)
    expect(normalizeCooldown(Number.NaN)).toBe(CODE_COOLDOWN_DEFAULT)
  })
})

describe('useEmailCode', () => {
  it('start(服务端秒数) 后进入冷却，按秒递减到 0', async () => {
    vi.useFakeTimers()
    const code = withScope(() => useEmailCode())

    expect(code.canSend()).toBe(true)
    code.start(3)
    expect(code.cooldown.value).toBe(3)
    expect(code.canSend()).toBe(false)

    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(code.cooldown.value).toBe(2)

    vi.advanceTimersByTime(2000)
    await nextTick()
    expect(code.cooldown.value).toBe(0)
    expect(code.canSend()).toBe(true)
  })

  it('以截止时间计算：中间漏掉若干次 tick 也不会拖慢倒计时', async () => {
    vi.useFakeTimers()
    let now = 1_000_000
    const code = withScope(() => useEmailCode(() => now))

    code.start(10)
    // 模拟标签页后台：时钟走了 4s，只有一次 tick 真正执行
    now += 4000
    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(code.cooldown.value).toBe(6)
  })

  it('sending 期间 cannot send；冷却中重复 start 只重置一次', () => {
    vi.useFakeTimers()
    const code = withScope(() => useEmailCode())

    code.sending.value = true
    expect(code.canSend()).toBe(false)
    code.sending.value = false

    code.start(60)
    code.start(5)
    expect(code.cooldown.value).toBe(5)
  })

  it('作用域销毁时清理定时器（不残留 tick）', () => {
    vi.useFakeTimers()
    const scope = effectScope()
    const code = scope.run(() => useEmailCode())!
    code.start(60)
    scope.stop()
    expect(vi.getTimerCount()).toBe(0)
  })
})