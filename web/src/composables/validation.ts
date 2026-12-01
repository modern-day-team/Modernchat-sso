/**
 * 认证/账号表单的前端校验（纯函数，便于单测）。
 *
 * 口径与后端 server/internal/service/account.go 的 Register/ChangePassword 对齐：
 * - 用户名：1-20 个字符（后端另有字符集校验，这里只挡长度与空白）
 * - 密码：6-72 位
 * - 邮箱：`^[^\s@]+@[^\s@]+\.[^\s@]+$`（基准 AuthView.vue:80 同一条，发送验证码前先挡一次）
 *
 * 返回空串表示通过，否则返回 i18n 键（页面用 t() 渲染，错误词条只有一份）。
 */
export const USERNAME_MAX = 20
export const PASSWORD_MIN = 6
export const PASSWORD_MAX = 72

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** 校验结果：i18n 键；空串 = 通过 */
export type FieldError = string

export function validateUsername(v: string): FieldError {
  const s = v.trim()
  if (!s) return 'auth.usernameRequired'
  if (s.length > USERNAME_MAX) return 'auth.usernameMax'
  return ''
}

export function validatePassword(v: string): FieldError {
  if (!v) return 'auth.passwordRequired'
  if (v.length < PASSWORD_MIN || v.length > PASSWORD_MAX) return 'auth.passwordLen'
  return ''
}

export function validateConfirm(password: string, confirm: string): FieldError {
  if (!confirm) return 'auth.confirmRequired'
  if (confirm !== password) return 'auth.pwdMismatch'
  return ''
}

export function validateEmail(v: string): FieldError {
  const s = v.trim()
  if (!s) return 'auth.emailRequired'
  if (!EMAIL_RE.test(s)) return 'auth.emailInvalid'
  return ''
}

export function validateCode(v: string): FieldError {
  if (!v.trim()) return 'auth.emailCodeRequired'
  return ''
}

export function validateNickname(v: string): FieldError {
  if (v.trim().length > USERNAME_MAX) return 'auth.nicknameTooLong'
  return ''
}

/**
 * 首轮失败时定位到第一个出错字段（焦点移过去，读屏用户也跟得上）。
 * 入参是字段顺序表，返回第一个有错的字段名。
 */
export function firstInvalid(errors: Record<string, FieldError>, order: readonly string[]): string | null {
  return order.find((k) => Boolean(errors[k])) ?? null
}