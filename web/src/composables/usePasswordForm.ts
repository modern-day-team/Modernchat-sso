import { computed, reactive, ref } from 'vue'

import { useAppI18n } from '@/i18n'
import { validateConfirm, validatePassword } from './validation'

export type PasswordField = 'oldPassword' | 'newPassword' | 'confirm'

/**
 * 改密表单（门户「安全」面板与 /reset 重置页共用）。
 *
 * 只负责字段、校验与显示密码开关；提交动作由页面注入（两处的接口不同：
 * PATCH /users/me/password 需要旧密码，POST /password-resets/:token 不需要）。
 */
export function usePasswordForm(opts: { withOld?: boolean } = {}) {
  const { t } = useAppI18n()
  const withOld = opts.withOld ?? true

  const form = reactive({ oldPassword: '', newPassword: '', confirm: '' })
  const show = reactive({ oldPassword: false, newPassword: false, confirm: false })
  /** 字段级校验错误（i18n 键） */
  const fieldErrors = reactive<Partial<Record<PasswordField, string>>>({})
  /** 提交失败的持久内联错误（已翻译） */
  const submitError = ref('')

  const order: PasswordField[] = withOld
    ? ['oldPassword', 'newPassword', 'confirm']
    : ['newPassword', 'confirm']

  function validate(): boolean {
    let ok = true
    if (withOld) {
      fieldErrors.oldPassword = form.oldPassword ? '' : 'auth.oldPasswordRequired'
      if (fieldErrors.oldPassword) ok = false
    }
    fieldErrors.newPassword = validatePassword(form.newPassword)
    if (fieldErrors.newPassword) ok = false
    fieldErrors.confirm = validateConfirm(form.newPassword, form.confirm)
    if (fieldErrors.confirm) ok = false
    return ok
  }

  /** 渲染用：字段错误文案（首个出错字段优先） */
  function errorOf(field: PasswordField): string {
    const key = fieldErrors[field]
    return key ? t(key) : ''
  }

  /** 字段值变化即清除该字段错误（用户开始修正后错误不再压在字段下） */
  function onInput(field: PasswordField) {
    delete fieldErrors[field]
    submitError.value = ''
  }

  function reset() {
    form.oldPassword = ''
    form.newPassword = ''
    form.confirm = ''
    for (const f of order) delete fieldErrors[f]
    submitError.value = ''
  }

  /** 表单是否已填过内容（离开未保存提醒用） */
  const dirty = computed(() => order.some((f) => form[f] !== ''))

  return { form, show, order, fieldErrors, submitError, validate, errorOf, onInput, reset, dirty }
}