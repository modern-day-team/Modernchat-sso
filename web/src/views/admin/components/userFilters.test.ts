import { describe, expect, it } from 'vitest'

import type { User } from '@/types'
import { PAGE_SIZE, hasNext, isBanned, normalizeKeyword, pageStats, totalPages } from './userFilters'

function user(id: number, patch: Partial<User> = {}): User {
  return {
    id,
    username: `u${id}`,
    nickname: `U${id}`,
    avatarColor: 'color',
    role: 'user',
    createdAt: '2025-01-01T00:00:00Z',
    ...patch,
  }
}

const NOW = Date.parse('2025-06-01T00:00:00Z')

/**
 * 账号列表的分页 / 筛选 / 封禁判定（从 AdminView 抽出的纯函数）。
 * 重点：封禁到期即视为正常；末页恰好占满时「下一页」仍不可用（旧实现的 page*size>=total 会错判）。
 */
describe('isBanned', () => {
  it('未封禁 / 已到期 / 未到期', () => {
    expect(isBanned({}, NOW)).toBe(false)
    expect(isBanned({ bannedUntil: '2025-05-31T23:59:59Z' }, NOW)).toBe(false)
    expect(isBanned({ bannedUntil: '2025-06-01T00:00:01Z' }, NOW)).toBe(true)
  })

  it('非法日期按未封禁处理', () => {
    expect(isBanned({ bannedUntil: 'not-a-date' }, NOW)).toBe(false)
  })
})

describe('pageStats', () => {
  it('统计本页站长与封禁，正常 = 总数 - 封禁', () => {
    const users = [
      user(1, { role: 'admin' }),
      user(2, { bannedUntil: '2099-01-01T00:00:00Z' }),
      user(3),
      user(4, { bannedUntil: '2000-01-01T00:00:00Z' }),
      user(5, { role: 'admin', bannedUntil: '2099-01-01T00:00:00Z' }),
    ]
    expect(pageStats(users, NOW)).toEqual({ admins: 2, banned: 2, active: 3 })
  })
})

describe('totalPages / hasNext', () => {
  it('空列表也算 1 页', () => {
    expect(totalPages(0)).toBe(1)
    expect(totalPages(PAGE_SIZE)).toBe(1)
    expect(totalPages(PAGE_SIZE + 1)).toBe(2)
  })

  it('末页恰好占满时没有下一页', () => {
    expect(hasNext(1, 20)).toBe(false)
    expect(hasNext(1, 21)).toBe(true)
    expect(hasNext(2, 40)).toBe(false)
    expect(hasNext(2, 41)).toBe(true)
    expect(hasNext(1, 0)).toBe(false)
  })
})

describe('normalizeKeyword', () => {
  it('去掉首尾空白', () => {
    expect(normalizeKeyword('  alice ')).toBe('alice')
    expect(normalizeKeyword('   ')).toBe('')
  })
})