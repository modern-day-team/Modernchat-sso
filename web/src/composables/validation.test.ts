import { describe, expect, it } from 'vitest'

import {
  firstInvalid,
  validateCode,
  validateConfirm,
  validateEmail,
  validateNickname,
  validatePassword,
  validateUsername,
} from './validation'

/**
 * 表单校验纯函数：覆盖注册/登录/改密/重置四页真正用到的边界。
 * 口径来源：后端 register（用户名 ≤20、密码 6-72、邮箱格式）与 auth 词条的现有集合。
 */
describe('validateUsername', () => {
  it('空与纯空白都视为未填', () => {
    expect(validateUsername('')).toBe('auth.usernameRequired')
    expect(validateUsername('   ')).toBe('auth.usernameRequired')
  })

  it('20 个字符通过，21 个字符报上限', () => {
    expect(validateUsername('a'.repeat(20))).toBe('')
    expect(validateUsername('a'.repeat(21))).toBe('auth.usernameMax')
  })

  it('首尾空白不计入长度', () => {
    expect(validateUsername(` ${'a'.repeat(20)} `)).toBe('')
  })
})

describe('validatePassword', () => {
  it('6 位通过、5 位与 73 位被拒', () => {
    expect(validatePassword('123456')).toBe('')
    expect(validatePassword('12345')).toBe('auth.passwordLen')
    expect(validatePassword('a'.repeat(73))).toBe('auth.passwordLen')
  })

  it('空值走必填', () => {
    expect(validatePassword('')).toBe('auth.passwordRequired')
  })

  it('允许空格作为密码字符（不 trim）', () => {
    expect(validatePassword('      ')).toBe('')
  })
})

describe('validateConfirm', () => {
  it('两次一致通过，不一致报错，空值报「请再次输入」', () => {
    expect(validateConfirm('abc123', 'abc123')).toBe('')
    expect(validateConfirm('abc123', 'abc124')).toBe('auth.pwdMismatch')
    expect(validateConfirm('abc123', '')).toBe('auth.confirmRequired')
  })
})

describe('validateEmail', () => {
  it('合法邮箱通过（含 + 与子域）', () => {
    expect(validateEmail('a@b.co')).toBe('')
    expect(validateEmail('first.last+tag@mail.example.org')).toBe('')
    expect(validateEmail('  a@b.co  ')).toBe('')
  })

  it('缺段 / 缺域名 / 含空白报格式错误，空值报必填', () => {
    expect(validateEmail('a@b')).toBe('auth.emailInvalid')
    expect(validateEmail('a b@c.d')).toBe('auth.emailInvalid')
    expect(validateEmail('@c.d')).toBe('auth.emailInvalid')
    expect(validateEmail('')).toBe('auth.emailRequired')
  })
})

describe('validateCode / validateNickname', () => {
  it('验证码必须非空', () => {
    expect(validateCode('123456')).toBe('')
    expect(validateCode('  ')).toBe('auth.emailCodeRequired')
  })

  it('昵称留空允许（服务端回落到用户名），超长报错', () => {
    expect(validateNickname('')).toBe('')
    expect(validateNickname('昵称'.repeat(10))).toBe('')
    expect(validateNickname('昵称'.repeat(11))).toBe('auth.nicknameTooLong')
  })
})

describe('firstInvalid', () => {
  it('按字段顺序返回第一个错误的字段名', () => {
    expect(firstInvalid({ a: '', b: 'x', c: 'y' }, ['a', 'b', 'c'])).toBe('b')
    expect(firstInvalid({ a: '', b: '', c: '' }, ['a', 'b', 'c'])).toBeNull()
  })
})