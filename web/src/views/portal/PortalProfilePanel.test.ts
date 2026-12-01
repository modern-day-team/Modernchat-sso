// @vitest-environment happy-dom
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useAuthStore } from '@/stores/auth'

import PortalProfilePanel from './PortalProfilePanel.vue'

/**
 * 资料面板的行为测试（邮箱验证码必填口径 + 错误文案渲染）。
 *
 * 重点是「经校验函数间接得到的 i18n 键」：validateCode 返回 'auth.emailCodeRequired'，
 * 页面用 t(errors.emailCode) 渲染。词条缺失时这里会看到原文键名——用 en 词条渲染，
 * 断言显示的是人话而不是 'auth.emailCodeRequired'。
 */
const updateProfile = vi.fn()

vi.mock('@/api', () => ({
  authApi: {
    updateProfile: (...args: unknown[]) => updateProfile(...args),
    sendEmailCode: vi.fn(),
  },
}))

/** 应用级 i18n 单例（main.ts 同款插件），locale 固定 en 以便断言文案 */
async function plugin() {
  const { default: i18n } = await import('@/i18n')
  i18n.global.locale.value = 'en-US'
  return i18n
}

async function mountPanel(props: { requireEmailVerify: boolean; settingsFailed?: boolean }) {
  return mount(PortalProfilePanel, {
    props: { settingsFailed: false, ...props },
    global: { plugins: [await plugin()] },
  })
}

async function submit(w: Awaited<ReturnType<typeof mountPanel>>) {
  await w.find('form').trigger('submit')
  await flushPromises()
}

beforeEach(() => {
  setActivePinia(createPinia())
  const auth = useAuthStore()
  auth.user = {
    id: 1,
    username: 'alice',
    nickname: 'Alice',
    email: 'old@example.com',
    emailVerified: true,
    role: 'user',
    banned: false,
  } as never
  updateProfile.mockReset()
  updateProfile.mockResolvedValue({ ok: true })
})

describe('PortalProfilePanel', () => {
  it('要求邮箱验证时换绑：验证码留空 → 内联显示真实提示而不是键名', async () => {
    const w = await mountPanel({ requireEmailVerify: true })
    expect(Boolean(w.find('#portal-email-code').exists())).toBe(false)

    await w.find('#portal-email').setValue('new@example.com')
    await flushPromises()
    expect(Boolean(w.find('#portal-email-code').exists())).toBe(true)

    await submit(w)
    const alerts = w.findAll('[role="alert"]').map((a) => a.text())
    expect(alerts).toContain('Please enter the email code')
    expect(w.text()).not.toContain('auth.emailCodeRequired')
    expect(updateProfile).not.toHaveBeenCalled()
  })

  it('填好邮箱与验证码 → PATCH 带上 email 与 emailCode', async () => {
    const w = await mountPanel({ requireEmailVerify: true })
    await w.find('#portal-email').setValue('new@example.com')
    await flushPromises()
    await w.find('#portal-email-code').setValue('123456')
    await submit(w)

    expect(updateProfile).toHaveBeenCalledTimes(1)
    expect(updateProfile).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'new@example.com', emailCode: '123456' }),
    )
  })

  it('站点不要求验证时换绑 → 不渲染验证码行', async () => {
    const w = await mountPanel({ requireEmailVerify: false })
    await w.find('#portal-email').setValue('new@example.com')
    await flushPromises()
    expect(Boolean(w.find('#portal-email-code').exists())).toBe(false)
  })

  it('邮箱格式错误 → 显示格式提示，不提交', async () => {
    const w = await mountPanel({ requireEmailVerify: true })
    await w.find('#portal-email').setValue('not-an-email')
    await flushPromises()
    await submit(w)
    const alerts = w.findAll('[role="alert"]').map((a) => a.text())
    expect(alerts).toContain('Invalid email address')
    expect(updateProfile).not.toHaveBeenCalled()
  })
})
