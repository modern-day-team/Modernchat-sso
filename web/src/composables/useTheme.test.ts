import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * useTheme 是模块级单例；每个用例 resetModules 取干净实例。
 * localStorage / matchMedia / documentElement 用 stub 模拟浏览器环境。
 */
let store: Map<string, string>
let attrs: Map<string, string>
const docEl = {
  setAttribute: (k: string, v: string) => void attrs.set(k, v),
  removeAttribute: (k: string) => void attrs.delete(k),
  getAttribute: (k: string) => attrs.get(k) ?? null,
}

let vue: typeof import('vue') | undefined

beforeEach(async () => {
  vi.resetModules()
  // Vue 运行时会在模块内访问全局 document：模块加载前先把 document stub 好
  if (!vue) vue = await import('vue')
  store = new Map()
  attrs = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  })
  vi.stubGlobal('document', { documentElement: docEl, createElement: () => ({}) })
  vi.stubGlobal('window', {
    matchMedia: () => ({ matches: false, addEventListener: () => undefined }),
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useTheme', () => {
  it("setTheme('dark') 写 theme-mode 属性并持久化到 mc_prefs", async () => {
    const { useTheme } = await import('./useTheme')
    useTheme().setTheme('dark')

    expect(attrs.get('theme-mode')).toBe('dark')
    expect(JSON.parse(store.get('mc_prefs') ?? '{}')).toMatchObject({ theme: 'dark' })
  })

  it('切回 light 后 theme-mode 为 light（不残留 dark）', async () => {
    const { useTheme } = await import('./useTheme')
    const { mode, setTheme } = useTheme()

    setTheme('dark')
    setTheme('light')

    expect(attrs.get('theme-mode')).toBe('light')
    expect(mode.value).toBe('light')
    expect(JSON.parse(store.get('mc_prefs') ?? '{}')).toMatchObject({ theme: 'light' })
  })

  it('写回 theme 时保留 mc_prefs 里的其他偏好字段', async () => {
    store.set('mc_prefs', JSON.stringify({ theme: 'light', lang: 'en-US' }))
    const { setTheme } = await import('./useTheme')
    setTheme('dark')

    expect(JSON.parse(store.get('mc_prefs') ?? '{}')).toMatchObject({ theme: 'dark', lang: 'en-US' })
  })

  it('initTheme 读取已保存的暗色偏好并落到 documentElement', async () => {
    store.set('mc_prefs', JSON.stringify({ theme: 'dark' }))
    const { initTheme, useTheme } = await import('./useTheme')
    initTheme()

    expect(attrs.get('theme-mode')).toBe('dark')
    expect(useTheme().mode.value).toBe('dark')
  })

  it('无偏好时默认为 auto，并按系统主题解析', async () => {
    vi.stubGlobal('window', {
      matchMedia: () => ({ matches: true, addEventListener: () => undefined }),
    })
    const { initTheme, useTheme } = await import('./useTheme')
    initTheme()

    expect(useTheme().theme.value).toBe('auto')
    expect(useTheme().mode.value).toBe('dark')
    expect(attrs.get('theme-mode')).toBe('dark')
  })
})