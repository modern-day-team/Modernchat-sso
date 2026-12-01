import { DialogPlugin, type DialogHandle, type DialogOptions } from '@/components/ui/feedback'
import { i18n } from '@/i18n'

/**
 * 确认框文本依赖 i18n；在组件外也能取到当前语言的词条
 * （i18n.global.t 不依赖 setup 上下文，useDialogConfirm 因此可被路由守卫等非组件代码调用）。
 */
const dialogText = { t: (key: string) => i18n.global.t(key) }

export interface ConfirmOptions {
  /** 标题（必填，读屏会把它当弹窗名称） */
  header: string
  /** 正文；多行用 \n 分段 */
  body?: string
  /** 确认按钮文案（默认取 common.confirm） */
  confirmText?: string
  /** 取消按钮文案（默认取 common.cancel） */
  cancelText?: string
  /** 危险操作：确认按钮标红 */
  danger?: boolean
  /** 点击确认后的异步动作；期间确认按钮保持 loading，结束后才关弹窗 */
  onConfirm: () => Promise<void> | void
  /** 取消 / ESC / 遮罩关闭后可选回调 */
  onCancel?: () => void
}

/** 正在显示的 confirm 句柄（同一时刻只允许一个待确认的危险操作） */
let activeHandle: DialogHandle | null = null

/**
 * 危险操作统一二次确认（封禁/解封/改角色/重置密码/在线更新/离开未保存表单）。
 *
 * API 与基准 feedback.ts:145 的 DialogPlugin.confirm 同形，额外把
 * 「loading 期间不闪退、确认只执行一次」这两件调用方容易写错的事收进来：
 * - 确认后先等 onConfirm 完成，再 destroy；失败（抛错）时弹窗保留，
 *   错误由调用方自行内联展示（toast 不替代内联错误）。
 * - 串行队列：已有确认框未关时，新的请求直接复用同一个（返回 false），不叠层。
 */
export function useDialogConfirm() {
  const { t } = dialogText

  function confirmed(options: ConfirmOptions): Promise<boolean> {
    if (activeHandle) return Promise.resolve(false)

    return new Promise<boolean>((resolve) => {
      let settled = false
      let busy = false
      // finish 只可能在 DialogPlugin.confirm 返回后的用户交互里触发，执行时 handle.current 必定已就绪
      const handle: { current: DialogHandle | null } = { current: null }
      const finish = (ok: boolean) => {
        if (settled) return
        settled = true
        activeHandle = null
        handle.current?.destroy()
        resolve(ok)
      }

      const dialogOptions: DialogOptions = {
        header: options.header,
        body: options.body ?? '',
        theme: options.danger ? 'danger' : 'default',
        confirmBtn: { content: options.confirmText ?? t('common.confirm'), theme: options.danger ? 'danger' : 'primary' },
        cancelBtn: options.cancelText ?? t('common.cancel'),
        async onConfirm() {
          // 双击 / 回车连按只执行一次
          if (busy) return
          busy = true
          try {
            await options.onConfirm()
            finish(true)
          } catch {
            // 失败不自动关弹窗：调用方用内联错误告知原因，用户可直接重试或取消
            busy = false
          }
        },
        onCancel() {
          options.onCancel?.()
          finish(false)
        },
        onClose() {
          // ESC / 遮罩：只触发 onClose，不重复走 onCancel
          if (!settled) {
            options.onCancel?.()
            finish(false)
          }
        },
      }
      handle.current = DialogPlugin.confirm(dialogOptions)
      activeHandle = handle.current
    })
  }

  return { confirmed }
}