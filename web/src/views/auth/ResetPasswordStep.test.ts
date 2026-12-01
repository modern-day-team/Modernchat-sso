// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'

import i18n from '@/i18n'
import ResetPasswordStep from './ResetPasswordStep.vue'

/**
 * 重置密码表单段（Forgot 第 2 步 / 独立 /reset 共用）：
 * 测行为，不测实现——字段错误紧贴字段（role=alert）、令牌改动不改父状态只发事件、
 * 字段输入冒泡到父组件、成功态给前往登录的链接。
 */
const t = i18n.global.t as (key: string) => string

let router: Router

function mountStep(props: Partial<InstanceType<typeof ResetPasswordStep>['$props']> = {}) {
  return mount(ResetPasswordStep, {
    props: {
      token: 'tok-123',
      fieldErrors: { oldPassword: '', newPassword: '', confirm: '' },
      submitError: '',
      tokenError: '',
      hasToken: true,
      resetting: false,
      done: false,
      ...props,
    },
    global: { plugins: [i18n, router] },
  })
}

beforeEach(() => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', name: 'login', component: { template: '<div />' } },
      // 组件不在应用路由上下文里挂载，初始地址 '' 用兜底路由接住，避免测试输出刷 404 噪声
      { path: '/:pathMatch(.*)*', component: { template: '<div />' } },
    ],
  })
})

afterEach(() => {
  document.body.innerHTML = ''
})

describe('ResetPasswordStep', () => {
  it('字段错误用 role=alert 内联显示在对应密码框之后', async () => {
    const wrapper = mountStep({
      fieldErrors: { oldPassword: '', newPassword: t('auth.passwordLen'), confirm: t('auth.pwdMismatch') },
    })

    const alerts = wrapper.findAll('.auth-field__error[role="alert"]')
    expect(alerts.map((a) => a.text())).toEqual([t('auth.passwordLen'), t('auth.pwdMismatch')])

    const newPwdField = wrapper.find('#reset-password')!.element.closest('.auth-field')!
    expect(newPwdField.querySelector('.auth-field__error')?.textContent).toContain(t('auth.passwordLen'))
  })

  it('输入密码只发 field-input 事件，不改父组件状态', async () => {
    const wrapper = mountStep()
    const input = wrapper.find('#reset-password')

    await input.setValue('new-pass-123')

    const events = wrapper.emitted('field-input')
    expect(events).toBeTruthy()
    expect(events![events!.length - 1]).toEqual(['newPassword', 'new-pass-123'])
    // 父组件传入的 props 没有被就地改写
    expect(wrapper.props('fieldErrors').newPassword).toBe('')
  })

  it('令牌改动走 update:token + tokenChange，提交失败横幅由父组件负责清空', async () => {
    const wrapper = mountStep({ submitError: t('auth.failed') })
    expect(wrapper.find('.auth-alert[role="alert"]').text()).toBe(t('auth.failed'))

    await wrapper.find('#reset-token').setValue('tok-456')

    expect(wrapper.emitted('update:token')![0]).toEqual(['tok-456'])
    expect(wrapper.emitted('tokenChange')).toHaveLength(1)
  })

  it('提交按钮触发 submit，并透传表单提交事件（可取消）', async () => {
    const wrapper = mountStep()
    const form = wrapper.find('form')

    await form.trigger('submit')

    const submitted = wrapper.emitted('submit')
    expect(submitted).toHaveLength(1)
    expect(submitted![0]![0]).toBeInstanceOf(Event)
  })

  it('成功态展示内联状态与前往登录链接，不再渲染表单', () => {
    const wrapper = mountStep({ done: true })

    expect(wrapper.find('[role="status"]').text()).toBe(t('reset.done'))
    expect(wrapper.find('a').attributes('href')).toBe('/login')
    expect(wrapper.find('form').exists()).toBe(false)
  })
})