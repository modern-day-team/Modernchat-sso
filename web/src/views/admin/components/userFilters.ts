import type { User } from '@/types'

/** 角色 / 状态筛选值（'' = 全部），与后端 admin/users 的查询参数同口径 */
export type RoleFilter = '' | 'user' | 'admin'
export type StatusFilter = '' | 'active' | 'banned'

export interface UserQuery {
  page: number
  pageSize: number
  kw: string
  role: RoleFilter
  status: StatusFilter
}

export const PAGE_SIZE = 20

/** 封禁是否仍在生效：bannedUntil 缺失或已过期都算未封禁 */
export function isBanned(u: Pick<User, 'bannedUntil'>, now: number = Date.now()): boolean {
  if (!u.bannedUntil) return false
  const t = new Date(u.bannedUntil).getTime()
  return Number.isFinite(t) && t > now
}

/** 本页统计（站长 / 正常 / 封禁），与列表同源，不另发请求 */
export function pageStats(users: User[], now: number = Date.now()) {
  let admins = 0
  let banned = 0
  for (const u of users) {
    if (u.role === 'admin') admins += 1
    if (isBanned(u, now)) banned += 1
  }
  return { admins, banned, active: users.length - banned }
}

export function totalPages(total: number, pageSize: number = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / pageSize))
}

/** 下一页是否可用（不能用 page * pageSize >= total：末页恰好占满时仍要能翻） */
export function hasNext(page: number, total: number, pageSize: number = PAGE_SIZE): boolean {
  return page < totalPages(total, pageSize)
}

/** 去掉空白后再提交搜索关键词（后端按 LIKE 匹配） */
export function normalizeKeyword(kw: string): string {
  return kw.trim()
}