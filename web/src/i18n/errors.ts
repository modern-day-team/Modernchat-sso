/**
 * 服务端错误消息翻译（适配自基准 i18n/errors.ts）。
 *
 * 后端错误体是中文文案（{error:"..."}，见 server/internal/apperr/apperr.go）；
 * 英文界面下按已知消息映射，未收录的消息原样透传（宁可显示中文也不要吞掉信息）。
 * 页面上展示错误目前走各页面自己的 useI18n().t，本翻译只在 useAppI18n().te 里使用，
 * 属于给后续阶段（逐页替换 TDesign、统一错误展示）打的地基，不是本阶段的功能变更。
 */
import type { Lang } from '.'

const exact: Record<string, string> = {
  // 认证与账号
  '参数不合法': 'Invalid input.',
  '邮箱格式不正确': 'Invalid email address.',
  '用户名已存在': 'This username is already taken.',
  '邮箱已被使用': 'This email is already in use.',
  '用户名或密码错误': 'Incorrect username or password.',
  '未登录或登录已过期': 'Not signed in, or the session has expired.',
  '账号封禁中': 'This account is banned.',
  '站点已关闭注册，请联系管理员': 'Registration is closed. Please contact the administrator.',
  '请填写邮箱': 'Please enter your email address.',
  '请填写邮箱验证码': 'Please enter the email verification code.',
  '验证码错误或已过期，请重新获取': 'The verification code is incorrect or expired. Please request a new one.',
  '站点尚未配置邮件服务，暂时无法发送验证码': 'Email is not configured on this site yet, so codes cannot be sent.',
  '验证邮件发送失败，请稍后重试': 'Failed to send the verification email. Please try again later.',
  '首个注册的账号需要安装令牌（SETUP_TOKEN），请向部署方索取':
    'The first account requires the setup token (SETUP_TOKEN). Ask your deployer for it.',
  '重置令牌无效或已过期': 'The reset token is invalid or expired.',
  '重置链接已失效，请重新申请': 'This reset link has expired. Please request a new one.',
  '旧密码不正确': 'The current password is incorrect.',
  // 站长
  '用户不存在': 'User not found.',
  'days 取值 0-3650（0 表示永久）': 'days must be 0-3650 (0 means permanent).',
  '不能封禁站长账号': 'The admin account cannot be banned.',
  'role 只能是 admin 或 user': 'role must be admin or user.',
  '至少需要保留一个站长': 'At least one admin must remain.',
  '需要站长权限': 'Admin permission required.',
  // 通用
  '操作过于频繁，请稍后再试': 'Too many requests. Please try again later.',
  '服务器开小差了，请稍后再试': 'Something went wrong. Please try again.',
  '站点维护中，请稍后再试': 'The site is under maintenance. Please try again later.',
  '请求超时，请稍后重试': 'Request timed out. Please try again.',
  '网络连接失败，请检查网络后重试': 'Network error. Check your connection and try again.',
  '登录已失效，请重新登录': 'Session expired. Please sign in again.',
}

const prefixes: Array<[string, string]> = [
  ['账号已锁定', 'Account locked'],
  ['账号封禁中', 'Account banned'],
]

export function translateError(msg: string, lang: Lang): string {
  if (!msg || lang !== 'en-US') return msg
  const hit = exact[msg]
  if (hit) return hit
  for (const [zh, en] of prefixes) {
    if (msg.startsWith(zh)) return msg.replace(zh, en)
  }
  return msg
}