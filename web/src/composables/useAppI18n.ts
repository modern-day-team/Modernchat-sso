/**
 * UI 套件统一文案入口（UiDialog / UiDrawer / UiDialogHost 用）。
 *
 * 形状与基准 composables/useAppI18n.ts 完全一致（`t` + `te`），因此这三处组件
 * 不用再写「SSO 适配」分叉，与基准逐字节同源。实现只是转出 i18n/index.ts 的同一份封装：
 * 本仓 `t` 与基准的 useI18n().t 行为一致，`te` 负责服务端中文错误 → 当前语言。
 */
export { useAppI18n } from '@/i18n'