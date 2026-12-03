import { describe, expect, it } from 'vitest'

import i18n from '@/i18n'
import enUS from '@/i18n/en-US'
import zhCN from '@/i18n/zh-CN'
import { useAppI18n } from './useAppI18n'

/** 递归展开文案树，得到 "a.b.c" 形式的叶子键 */
function leafKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? leafKeys(v as Record<string, unknown>, `${prefix}${k}.`)
      : [`${prefix}${k}`],
  )
}

/**
 * 中英词条必须一一对应：只加一边会导致另一种语言下直接显示键名。
 * 同时校验 UI 套件依赖的 useAppI18n 转出了当前语言的翻译。
 */
describe('i18n 词条', () => {
  it('中英两套词条的键完全一致', () => {
    const zh = leafKeys(zhCN as unknown as Record<string, unknown>).sort()
    const en = leafKeys(enUS as unknown as Record<string, unknown>).sort()
    expect(en).toEqual(zh)
  })

  it('Common 按钮文案在中英两套里都存在（UiDialog / UiDialogHost 依赖）', () => {
    for (const key of ['common.confirm', 'common.cancel', 'common.close', 'common.retry', 'common.loading']) {
      expect(i18n.global.te(key, 'zh-CN')).toBe(true)
      expect(i18n.global.te(key, 'en-US')).toBe(true)
    }
  })

  it('useAppI18n 返回当前语言的 t 与服务端错误翻译 te', () => {
    const { t, te } = useAppI18n()

    const prev = i18n.global.locale.value
    try {
      // CI（vitest 默认 node 环境）无浏览器语言探测，locale 可能落在 en-US；
      // 显式钉住语言，断言与运行环境无关。
      i18n.global.locale.value = 'zh-CN'
      expect(t('common.confirm')).toBe(zhCN.common.confirm)

      i18n.global.locale.value = 'en-US'
      expect(te(new Error('用户名或密码错误'))).toBe('Incorrect username or password.')
    } finally {
      i18n.global.locale.value = prev
    }
  })
})