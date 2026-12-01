// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'

import i18n from '@/i18n'
import { settingsApi, type SiteSettings } from '@/api'
import UiInputNumber from '@/components/ui/UiInputNumber.vue'
import AdminSettingsView from './AdminSettingsView.vue'
import SettingsGroup from './components/SettingsGroup.vue'

/**
 * 站点设置页：测行为而非实现。
 * 1) 加载失败 → 内联 role=alert + 重试按钮，保存被锁住（不能用默认值覆盖线上配置）；
 * 2) 重试成功后解锁；字段校验失败内联在字段下，不发保存；
 * 3) 分组卡是纯展示件，标题/描述/插槽透传。
 */
const t = i18n.global.t as (key: string) => string

const SETTINGS: SiteSettings = {
  allowRegister: true,
  requireEmailVerify: false,
  requireInviteCode: false,
  maintenanceMode: false,
  maintenanceMessage: '',
  loginMaxAttempts: 5,
  loginLockMinutes: 15,
}

let host: ReturnType<typeof mount> | null = null

/**
 * 页面用了 onBeforeRouteLeave（未保存离开确认），必须由路由渲染挂载，
 * 否则守卫拿不到当前 route record。
 */
async function mountView() {
  const router: Router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/admin/settings', component: AdminSettingsView }],
  })
  await router.push('/admin/settings')
  await router.isReady()
  host = mount(RouterView, { global: { plugins: [i18n, router], components: { UiInputNumber } } })
  await flushPromises()
  return host
}

beforeEach(() => {
  setActivePinia(createPinia())
})

afterEach(() => {
  host?.unmount()
  host = null
  vi.restoreAllMocks()
})

describe('AdminSettingsView', () => {
  it('加载失败时内联持久错误并锁住保存，重试成功后恢复', async () => {
    const get = vi.spyOn(settingsApi, 'getAdmin').mockRejectedValueOnce(new Error('boom'))
    const wrapper = await mountView()

    const alert = wrapper.find('.settings-error[role="alert"]')
    expect(alert.exists()).toBe(true)
    expect(alert.text()).toContain(t('settings.loadFailed'))
    expect(wrapper.find('.settings-body').exists()).toBe(false)

    get.mockResolvedValueOnce({ ...SETTINGS })
    await alert.find('button').trigger('click')
    await flushPromises()

    expect(wrapper.find('.settings-error').exists()).toBe(false)
    expect(wrapper.find('.settings-body').exists()).toBe(true)
  })

  it('加载成功后未改动时保存按钮禁用（dirty 才可保存）', async () => {
    vi.spyOn(settingsApi, 'getAdmin').mockResolvedValueOnce({ ...SETTINGS })
    const wrapper = await mountView()

    const save = wrapper.findAll('button').at(-1)!
    expect(save.attributes('disabled')).toBeDefined()
  })

  it('字段校验失败时内联提示且不发起保存请求', async () => {
    vi.spyOn(settingsApi, 'getAdmin').mockResolvedValueOnce({ ...SETTINGS })
    const update = vi.spyOn(settingsApi, 'update')
    const wrapper = await mountView()

    const attempts = wrapper.findComponent(UiInputNumber)
    expect(attempts.exists()).toBe(true)

    // 阈值改成 1（合法区间是 0 或 2-20）→ 保存被字段校验拦下，不发请求
    attempts.vm.$emit('update:modelValue', 1)
    await flushPromises()
    const save = wrapper.findAll('button').at(-1)!
    expect(save.attributes('disabled')).toBeUndefined()
    await save.trigger('click')
    await flushPromises()

    expect(wrapper.find('.setting-field__error[role="alert"]').text()).toBe(t('settings.invalidAttempts'))
    expect(update).not.toHaveBeenCalled()
  })
})

describe('SettingsGroup', () => {
  it('透传标题/描述与内容插槽', () => {
    const wrapper = mount(SettingsGroup, {
      props: { icon: 'i-lucide-lock', title: '安全', description: '登录安全' },
      slots: { default: '<p class="probe">x</p>' },
      global: { plugins: [i18n] },
    })
    expect(wrapper.find('.group-head__title').text()).toBe('安全')
    expect(wrapper.find('.group-head__desc').text()).toBe('登录安全')
    expect(wrapper.find('.probe').exists()).toBe(true)
    // 图标容器对读屏隐藏——标题已承载语义
    expect(wrapper.find('.group-head__icon').attributes('aria-hidden')).toBe('true')
  })
})