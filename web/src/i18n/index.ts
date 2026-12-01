import { getCurrentInstance } from 'vue'
import { createI18n, useI18n } from 'vue-i18n'

import { translateError } from './errors'
import enUS from './en-US'
import zhCN from './zh-CN'

export type Lang = 'zh-CN' | 'en-US'

const LANG_KEY = 'sso_lang'

/**
 * 默认语言：已保存 → 浏览器语言（zh 开头为中文，其余英文）。
 * localStorage 被禁用时直接按浏览器语言，不打断启动。
 */
export function detectLang(): Lang {
  let saved: string | null = null
  try {
    saved = localStorage.getItem(LANG_KEY)
  } catch {
    saved = null
  }
  if (saved === 'zh-CN' || saved === 'en-US') return saved
  return typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('zh')
    ? 'zh-CN'
    : 'en-US'
}

/** 文案已内联加载（基准按需动态 import；本仓词条量小，静默加载可避免首帧闪 key） */
const i18n = createI18n({
  legacy: false,
  locale: detectLang(),
  fallbackLocale: 'zh-CN',
  messages: {
    'zh-CN': zhCN,
    'en-US': enUS,
  },
})

/**
 * 统一文案入口（位置与形状对齐基准 composables/useAppI18n.ts）：
 * - t：当前组件的翻译函数
 * - te：服务端中文错误 → 当前语言。**在组件外也能调用**（api 层、全局弹窗队列），
 *   此时退回 i18n.global 上的 t；不在 vue-i18n 上下文里直接 useI18n() 会告警并拿不到翻译。
 */
export function useAppI18n() {
  const instance = getCurrentInstance()
  const { t } = instance ? useI18n() : { t: (key: string) => i18n.global.t(key) }
  const te = (e: unknown) => {
    const msg = e instanceof Error ? e.message : String(e ?? '')
    return translateError(msg, i18n.global.locale.value as Lang)
  }
  return { t, te }
}

/** 切换语言并持久化（账号中心偏好区调用；导出名与既有页面调用保持一致） */
export function setLang(lang: Lang) {
  i18n.global.locale.value = lang
  try {
    localStorage.setItem(LANG_KEY, lang)
  } catch {
    /* 隐私模式：本次会话内生效即可 */
  }
  // 与基准 setLang 一致：同步 <html lang>，读屏与浏览器自动翻译都依赖它
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('lang', lang === 'zh-CN' ? 'zh-CN' : 'en')
  }
}

export { i18n }
export default i18n