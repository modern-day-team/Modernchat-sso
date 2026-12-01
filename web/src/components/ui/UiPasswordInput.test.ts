// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'

import zhCN from '@/i18n/zh-CN'

import UiPasswordInput from './UiPasswordInput.vue'

/**
 * 回归：切换按钮曾经被放进 UiInput 的 #suffix 插槽，而 UiInput 与基准同源、没有这个插槽，
 * 按钮被静默丢弃（vue-tsc 也不报错）。这里用真渲染保证按钮存在且行为正确。
 */
function mountInput(modelValue = '') {
  return mount(UiPasswordInput, {
    props: { modelValue, id: 'pwd', ariaLabel: 'Password' },
    global: { plugins: [createI18n({ legacy: false, locale: 'zh-CN', messages: { 'zh-CN': zhCN } })] },
  })
}

describe('UiPasswordInput', () => {
  it('渲染显示/隐藏切换按钮，默认隐藏密码', () => {
    const w = mountInput('secret')
    const btn = w.get('button[aria-pressed]')
    // 按钮若被丢弃，w.get 会直接抛错，这条断言就是防回归的核心
    expect(btn.attributes('type')).toBe('button')
    expect(btn.attributes('aria-label')).toBe(zhCN.auth.showPwd)
    expect(btn.attributes('title')).toBe(zhCN.auth.showPwd)
    expect(btn.attributes('aria-pressed')).toBe('false')
    expect(w.get('input').attributes('type')).toBe('password')
  })

  it('点击后切换成明文，标签与 aria-pressed 同步', async () => {
    const w = mountInput('secret')
    const btn = w.get('button[aria-pressed]')
    await btn.trigger('click')

    expect(w.get('input').attributes('type')).toBe('text')
    expect(btn.attributes('aria-pressed')).toBe('true')
    expect(btn.attributes('aria-label')).toBe(zhCN.auth.hidePwd)
    expect(btn.attributes('title')).toBe(zhCN.auth.hidePwd)

    await btn.trigger('click')
    expect(w.get('input').attributes('type')).toBe('password')
    expect(btn.attributes('aria-pressed')).toBe('false')
  })

  it('输入透传给上层 v-model，回车透传 enter', async () => {
    const w = mountInput()
    const input = w.get('input')
    await input.setValue('abc')
    await input.trigger('keydown', { key: 'Enter' })
    expect(w.emitted('update:modelValue')).toEqual([['abc']])
    expect(w.emitted('enter')).toHaveLength(1)
  })

  it('id 与 aria-label 落在原生 input 上（label for / 读屏关联）', () => {
    const input = mountInput().get('input')
    expect(input.attributes('id')).toBe('pwd')
    expect(input.attributes('aria-label')).toBe('Password')
  })
})