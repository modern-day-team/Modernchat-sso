import { computed, ref } from 'vue'

/**
 * 主题切换：亮/暗跟随 TDesign 令牌体系（documentElement[theme-mode]），
 * 偏好持久化到 localStorage 的 "mc_prefs"（JSON，项目组跨仓库同源键）。
 * 所有颜色走 --td-*，切换即时全站生效。
 *
 * 语义对齐 Modernchat-new/web/src/stores/prefs.ts 的 theme 部分：
 * - theme 三态 auto / light / dark，"auto" 跟随 prefers-color-scheme；
 * - 解析结果写到 documentElement 的 theme-mode 属性（基准在 light 时写 "light"）。
 *
 * 适配（SSO）：保留本仓既有的导出形状，现有页面与 main.ts 无需改动：
 * - useTheme() 返回 { mode, setTheme }：mode 是 'light' | 'dark' 的解析结果
 *   （HomeView 的外观开关与 pageTheme 直接读它），setTheme('light' | 'dark')；
 * - initTheme() 启动时读偏好并落 DOM、监听系统主题变化。
 */
export type ThemeMode = 'light' | 'dark'
export type Theme = ThemeMode | 'auto'

/** 偏好存储键（跨仓库同源） */
export const PREFS_KEY = 'mc_prefs'

interface StoredPrefs {
  theme?: Theme
  [key: string]: unknown
}

function isTheme(v: unknown): v is Theme {
  return v === 'auto' || v === 'light' || v === 'dark'
}

function readPrefs(): StoredPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as StoredPrefs) : {}
  } catch {
    // 隐私模式禁用 / 被写成非 JSON：视为无偏好，不打断启动
    return {}
  }
}

/** 写回偏好：只替换 theme 字段，保留其他偏好（跨仓库同键共享） */
function writeTheme(theme: Theme) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ ...readPrefs(), theme }))
  } catch {
    // 配额满 / 隐私模式：本次会话内仍生效，下次启动回退默认
  }
}

function systemDark(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false
}

// 模块级单例状态：多个组件拿到的是同一份偏好
const theme = ref<Theme>('auto')
const darkQuery = ref(false)

const resolved = computed<ThemeMode>(() =>
  theme.value === 'auto' ? (darkQuery.value ? 'dark' : 'light') : theme.value,
)

function apply() {
  if (typeof document === 'undefined') return
  document.documentElement.setAttribute('theme-mode', resolved.value)
}

/** 设置主题并持久化；立即应用到 documentElement */
export function setTheme(t: Theme) {
  theme.value = t
  writeTheme(t)
  apply()
}

/** 启动时调用一次：读偏好、写 theme-mode、监听系统主题变化。重复调用幂等。 */
let initialized = false
export function initTheme() {
  if (initialized) return
  initialized = true

  const saved = readPrefs().theme
  theme.value = isTheme(saved) ? saved : 'auto'
  darkQuery.value = systemDark()
  apply()

  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
      darkQuery.value = e.matches
      if (theme.value === 'auto') apply()
    })
  }
}

/** 组合式入口（与既有 useTheme() 同形） */
export function useTheme() {
  return { mode: resolved, theme, setTheme, initTheme }
}