import { ref } from 'vue'

/**
 * 主题切换：亮/暗跟随 TDesign 令牌体系（documentElement[theme-mode='dark']），
 * 偏好持久化到 localStorage（sso_theme）。所有颜色走 --td-*，切换即时全站生效。
 */
export type ThemeMode = 'light' | 'dark'

const THEME_KEY = 'sso_theme'

function detect(): ThemeMode {
  const saved = localStorage.getItem(THEME_KEY)
  return saved === 'dark' ? 'dark' : 'light'
}

const mode = ref<ThemeMode>(detect())

function apply(next: ThemeMode) {
  mode.value = next
  if (next === 'dark') {
    document.documentElement.setAttribute('theme-mode', 'dark')
  } else {
    document.documentElement.removeAttribute('theme-mode')
  }
  localStorage.setItem(THEME_KEY, next)
}

/** 应用启动时调用：把持久化的偏好落到 DOM */
export function initTheme() {
  apply(mode.value)
}

export function useTheme() {
  const setTheme = (next: ThemeMode) => apply(next)
  return { mode, setTheme }
}
