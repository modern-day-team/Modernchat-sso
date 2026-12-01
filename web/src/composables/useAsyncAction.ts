import { ref, type Ref } from 'vue'

import { useAppI18n } from '@/i18n'

/** 把任意异常归一成「当前语言」的可读文案（服务端中文错误经 te() 翻译） */
export type ErrorTranslator = (e: unknown) => string

/**
 * 一次异步写操作的统一状态（替代各页面手写的 loading / error / try-catch-finally）：
 * - pending：防重复提交，按钮直接绑 :loading
 * - error：最近一次失败的文案；页面把它内联渲染成 role=alert（不靠 toast）
 *
 * 失败不吞：调用方用返回值判断成败，需要 toast 时由调用方显式 MessagePlugin.error。
 */
export function useAsyncAction() {
  const { te } = useAppI18n()

  const pending = ref(false)
  const error = ref('')

  /** 执行一个异步动作；成功返回 true，失败把错误写进 error 并返回 false */
  async function run(fn: () => Promise<unknown>): Promise<boolean> {
    if (pending.value) return false
    pending.value = true
    error.value = ''
    try {
      await fn()
      return true
    } catch (e) {
      error.value = te(e)
      return false
    } finally {
      pending.value = false
    }
  }

  function clear() {
    error.value = ''
  }

  return { pending: pending as Ref<boolean>, error: error as Ref<string>, run, clear }
}

/**
 * 一组表单字段的校验错误表（字段名 → i18n 键）。
 * 提交前整体校验；字段值变化时清除该字段的错误（错误随修正确认消失）。
 */
export function useFieldErrors<K extends string>(order: readonly K[]) {
  const { t } = useAppI18n()
  const errors = ref<Partial<Record<K, string>>>({})

  function set(field: K, key: string) {
    if (key) errors.value[field] = key
    else delete errors.value[field]
  }

  function clear(field: K) {
    delete errors.value[field]
  }

  function clearAll() {
    errors.value = {}
  }

  function hasAny(): boolean {
    return order.some((k) => Boolean(errors.value[k]))
  }

  /** 渲染用：字段错误文案（已翻译），无错返回空串 */
  function message(field: K): string {
    const k = errors.value[field]
    return k ? t(k) : ''
  }

  return { errors, set, clear, clearAll, hasAny, message }
}