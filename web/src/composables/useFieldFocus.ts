import { nextTick } from 'vue'

/** 可聚焦控件的最小形状（UI 套件通过 defineExpose 暴露的 focus） */
export interface FocusableControl {
  focus: () => void
}

/**
 * 复合控件（如 UiPasswordInput，根节点是 UiInput 而不是原生 input）。
 * 原生 <input> 直接 focus() 即可；复合控件要聚焦到最内层真正的表单控件，
 * 否则焦点会停在只读的容器上，用户按键没有反应。
 */
function focusInside(el: unknown) {
  if (!el || typeof el !== 'object') return
  const root = (el as { $el?: HTMLElement }).$el
  const control = (el as FocusableControl)
  if (!root) {
    control.focus?.()
    return
  }
  const focusable = root.querySelector<HTMLElement>('input, textarea, select')
  if (focusable) {
    focusable.focus()
    return
  }
  control.focus?.()
}

/**
 * 表单提交失败时把焦点带到第一个出错的字段。
 *
 * 模板里给控件写 `:ref="setRef('username')"`；调用 focusField('username')。
 * 用 ref 表而不是逐个 ref 变量，字段一多也不用改组合式函数的签名。
 */
export function useFieldFocus<K extends string>() {
  const controls = new Map<K, unknown>()

  function setRef(field: K) {
    return (el: unknown) => {
      // v-if 卸载时 Vue 传 null：从表里移除，避免聚焦已不在 DOM 的控件
      if (el) controls.set(field, el)
      else controls.delete(field)
    }
  }

  /** 下一帧聚焦；找不到控件时静默（错误文案本身仍是 role=alert，读屏照样播报） */
  function focusField(field: K | null | undefined) {
    if (!field) return
    void nextTick(() => focusInside(controls.get(field)))
  }

  return { setRef, focusField }
}