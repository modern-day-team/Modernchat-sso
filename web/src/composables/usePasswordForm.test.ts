import { describe, expect, it } from 'vitest'

import i18n from '@/i18n'
import { usePasswordForm } from './usePasswordForm'

const zh = i18n.global.t as (key: string) => string

/**
 * 改密表单（门户安全面板 / 重置页共用）：
 * 字段校验口径、首个错误文案、输入即清除错误、成功后 reset。
 */
describe('usePasswordForm（带旧密码）', () => {
  it('三项都为空时逐个报错', () => {
    const p = usePasswordForm({ withOld: true })
    expect(p.validate()).toBe(false)
    expect(p.fieldErrors.oldPassword).toBe('auth.oldPasswordRequired')
    expect(p.fieldErrors.newPassword).toBe('auth.passwordRequired')
    expect(p.fieldErrors.confirm).toBe('auth.confirmRequired')
  })

  it('新密码长度不合规 / 两次不一致都能被挡下', () => {
    const p = usePasswordForm({ withOld: true })
    p.form.oldPassword = 'old-pass'
    p.form.newPassword = '123'
    p.form.confirm = '123'
    expect(p.validate()).toBe(false)
    expect(p.fieldErrors.newPassword).toBe('auth.passwordLen')

    p.form.newPassword = '123456'
    p.form.confirm = '123457'
    expect(p.validate()).toBe(false)
    expect(p.fieldErrors.confirm).toBe('auth.pwdMismatch')
  })

  it('全部合法时通过，errorOf 返回空串', () => {
    const p = usePasswordForm({ withOld: true })
    p.form.oldPassword = 'old-pass'
    p.form.newPassword = 'new-pass'
    p.form.confirm = 'new-pass'
    expect(p.validate()).toBe(true)
    expect(p.errorOf('newPassword')).toBe('')
  })

  it('字段输入后清除该字段错误与提交错误', () => {
    const p = usePasswordForm({ withOld: true })
    p.validate()
    expect(p.errorOf('oldPassword')).toBe(zh('auth.oldPasswordRequired'))
    p.submitError.value = '旧密码不正确'
    p.onInput('oldPassword')
    expect(p.fieldErrors.oldPassword).toBeUndefined()
    expect(p.submitError.value).toBe('')
    // 其他字段的错误不受影响
    expect(p.fieldErrors.newPassword).toBe('auth.passwordRequired')
  })

  it('dirty 反映是否填过内容，reset 后清空', () => {
    const p = usePasswordForm({ withOld: true })
    expect(p.dirty.value).toBe(false)
    p.form.newPassword = 'x'
    expect(p.dirty.value).toBe(true)
    p.reset()
    expect(p.dirty.value).toBe(false)
    expect(p.form.newPassword).toBe('')
  })
})

describe('usePasswordForm（重置页：无旧密码）', () => {
  it('不要求旧密码，字段顺序不含 oldPassword', () => {
    const p = usePasswordForm({ withOld: false })
    expect(p.order).toEqual(['newPassword', 'confirm'])
    p.form.newPassword = 'new-pass'
    p.form.confirm = 'new-pass'
    expect(p.validate()).toBe(true)
    expect(p.fieldErrors.oldPassword).toBeUndefined()
  })

  it('dirty 只看新密码与确认', () => {
    const p = usePasswordForm({ withOld: false })
    // 无旧密码模式下 dirty 不该被 oldPassword 影响（这里直接写内部字段模拟残留）
    ;(p.form as { oldPassword: string }).oldPassword = 'legacy'
    expect(p.dirty.value).toBe(false)
  })
})