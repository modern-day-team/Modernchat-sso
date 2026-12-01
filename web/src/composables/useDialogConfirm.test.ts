import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'

import { dialogInternals, mcDialog } from '@/components/ui/feedback'
import { useDialogConfirm } from './useDialogConfirm'

/**
 * useDialogConfirm：危险操作二次确认的约定——
 * 1) 确认动作完成后才关弹窗；失败时弹窗保留（错误由调用方内联展示）；
 * 2) 确认只执行一次（连点/回车重复触发不重复写库）；
 * 3) 同一时刻只有一个待确认框，新请求不叠层；
 * 4) 取消 / ESC 返回 false 且不执行动作。
 *
 * feedback.ts 是模块级单例：每个用例前清空当前弹窗。
 */
async function inScope<T>(fn: () => Promise<T>): Promise<T> {
  const scope = effectScope()
  try {
    return await scope.run(fn) as T
  } finally {
    scope.stop()
  }
}

beforeEach(() => {
  if (mcDialog.visible) dialogInternals.onDismiss()
})

describe('useDialogConfirm', () => {
  it('确认成功后返回 true，并在 onConfirm 完成后关闭弹窗', async () => {
    const { confirmed } = useDialogConfirm()
    let resolvedWhileVisible = true
    const action = vi.fn(async () => {
      // onConfirm 执行时弹窗必须还开着（loading 中不闪退）
      resolvedWhileVisible = mcDialog.visible
    })
    const p = inScope(() =>
      confirmed({
        header: '重置密码',
        body: '确定吗',
        danger: true,
        onConfirm: action,
      }),
    )
    expect(mcDialog.visible).toBe(true)
    expect(mcDialog.danger).toBe(true)

    dialogInternals.onConfirmClick()
    await expect(p).resolves.toBe(true)
    expect(action).toHaveBeenCalledTimes(1)
    expect(resolvedWhileVisible).toBe(true)
    expect(mcDialog.visible).toBe(false)
  })

  it('onConfirm 抛错时保持弹窗打开并返回 false，用户可重试', async () => {
    const { confirmed } = useDialogConfirm()
    const action = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(undefined)

    const p = inScope(() =>
      confirmed({
        header: '解封',
        onConfirm: action,
      }),
    )
    dialogInternals.onConfirmClick()
    await Promise.resolve()
    await Promise.resolve()
    expect(mcDialog.visible).toBe(true)

    // 重试成功后才关闭
    dialogInternals.onConfirmClick()
    await expect(p).resolves.toBe(true)
    expect(action).toHaveBeenCalledTimes(2)
    expect(mcDialog.visible).toBe(false)
  })

  it('连点确认只执行一次动作', async () => {
    const { confirmed } = useDialogConfirm()
    let release!: () => void
    const action = vi.fn(
      () =>
        new Promise<void>((r) => {
          release = r
        }),
    )
    const p = inScope(() => confirmed({ header: 'x', onConfirm: action }))
    dialogInternals.onConfirmClick()
    dialogInternals.onConfirmClick()
    dialogInternals.onConfirmClick()
    expect(action).toHaveBeenCalledTimes(1)
    release()
    await expect(p).resolves.toBe(true)
  })

  it('取消返回 false 且不执行动作', async () => {
    const { confirmed } = useDialogConfirm()
    const action = vi.fn()
    const p = inScope(() => confirmed({ header: 'x', onConfirm: action }))
    dialogInternals.onCancelClick()
    await expect(p).resolves.toBe(false)
    expect(action).not.toHaveBeenCalled()
  })

  it('ESC / 遮罩关闭同样返回 false', async () => {
    const { confirmed } = useDialogConfirm()
    const p = inScope(() => confirmed({ header: 'x', onConfirm: vi.fn() }))
    dialogInternals.onDismiss()
    await expect(p).resolves.toBe(false)
  })

  it('已有确认框未关时，新请求不叠层并直接返回 false', async () => {
    const { confirmed } = useDialogConfirm()
    const first = inScope(() => confirmed({ header: 'A', onConfirm: vi.fn() }))
    await expect(confirmed({ header: 'B', onConfirm: vi.fn() })).resolves.toBe(false)
    expect(mcDialog.header).toBe('A')

    // 关掉第一个之后，新的确认可以正常进队
    dialogInternals.onCancelClick()
    await expect(first).resolves.toBe(false)
    const third = inScope(() => confirmed({ header: 'C', onConfirm: vi.fn() }))
    expect(mcDialog.header).toBe('C')
    dialogInternals.onCancelClick()
    await third
  })
})