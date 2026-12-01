import { describe, expect, it, vi } from 'vitest'

import type { User } from '@/types'
import { resolveAdminAccess, resolvePublicAccess, safeRedirect } from './guards'

function user(role: 'user' | 'admin'): User {
  return {
    id: 1,
    username: 'alice',
    nickname: 'Alice',
    avatarColor: 'var(--td-brand-color)',
    role,
    createdAt: '2025-01-01T00:00:00Z',
  }
}

/**
 * 路由守卫：/admin* 的登录态与角色判定、门户与认证页的互斥跳转、回跳地址白名单。
 * 这些规则直接决定「谁能进后台」，所以按行为测（入参 → 决策），不测 router 内部实现。
 */
describe('resolveAdminAccess', () => {
  it('未登录 → 回登录页并带上来路', async () => {
    const fetchMe = vi.fn()
    const d = await resolveAdminAccess({ isLoggedIn: false, user: null, fetchMe }, '/admin/settings')
    expect(d).toEqual({ kind: 'redirect', name: 'login', query: { redirect: '/admin/settings' } })
    expect(fetchMe).not.toHaveBeenCalled()
  })

  it('已登录但内存里没有 user：先 fetchMe 再判角色', async () => {
    const snapshot: { isLoggedIn: boolean; user: User | null; fetchMe: () => Promise<void> } = {
      isLoggedIn: true,
      user: null,
      fetchMe: async () => {
        snapshot.user = user('admin')
      },
    }
    const d = await resolveAdminAccess(snapshot, '/admin')
    expect(snapshot.user).not.toBeNull()
    expect(d).toEqual({ kind: 'allow' })
  })

  it('非站长 → 回门户（不暴露后台）', async () => {
    const d = await resolveAdminAccess({ isLoggedIn: true, user: user('user'), fetchMe: vi.fn() }, '/admin')
    expect(d).toEqual({ kind: 'redirect', name: 'home' })
  })

  it('fetchMe 抛错 → 回门户并带可重试的错误标记（不静默当成未登录）', async () => {
    const d = await resolveAdminAccess(
      { isLoggedIn: true, user: null, fetchMe: async () => Promise.reject(new Error('network')) },
      '/admin',
    )
    expect(d).toEqual({ kind: 'redirect', name: 'home', query: { error: 'admin.authCheckFailed' } })
  })

  it('fetchMe 期间 401 清掉了登录态 → 回登录页', async () => {
    const snapshot = {
      isLoggedIn: true,
      user: null as User | null,
      fetchMe: async () => {
        snapshot.isLoggedIn = false
      },
    }
    const d = await resolveAdminAccess(snapshot, '/admin/update')
    expect(d).toEqual({ kind: 'redirect', name: 'login', query: { redirect: '/admin/update' } })
  })

  it('fetchMe 静默失败（拿不到 user 但仍是登录态）→ 门户 + 错误标记', async () => {
    const d = await resolveAdminAccess({ isLoggedIn: true, user: null, fetchMe: async () => undefined }, '/admin')
    expect(d).toEqual({ kind: 'redirect', name: 'home', query: { error: 'admin.authCheckFailed' } })
  })
})

describe('resolvePublicAccess', () => {
  it('未登录访问门户 → 登录页', () => {
    expect(resolvePublicAccess({ isLoggedIn: false }, { name: 'home', path: '/' })).toEqual({
      kind: 'redirect',
      name: 'login',
    })
  })

  it('已登录访问登录/注册 → 门户', () => {
    expect(resolvePublicAccess({ isLoggedIn: true }, { name: 'login', path: '/login' })).toEqual({
      kind: 'redirect',
      name: 'home',
    })
    expect(resolvePublicAccess({ isLoggedIn: true }, { name: 'register', path: '/register' })).toEqual({
      kind: 'redirect',
      name: 'home',
    })
  })

  it('忘记/重置页登录后仍然可访问（链接可能来自邮件）', () => {
    expect(resolvePublicAccess({ isLoggedIn: true }, { name: 'forgot', path: '/forgot' })).toEqual({ kind: 'allow' })
    expect(resolvePublicAccess({ isLoggedIn: true }, { name: 'reset', path: '/reset' })).toEqual({ kind: 'allow' })
  })
})

describe('safeRedirect', () => {
  it('只接受站内绝对路径', () => {
    expect(safeRedirect('/admin/users?page=2')).toBe('/admin/users?page=2')
    expect(safeRedirect('https://evil.example')).toBe('/')
    expect(safeRedirect('//evil.example')).toBe('/')
    expect(safeRedirect(undefined)).toBe('/')
    expect(safeRedirect(['/a'])).toBe('/')
    expect(safeRedirect('relative')).toBe('/')
  })

  it('回退值可指定', () => {
    expect(safeRedirect(null, '/login')).toBe('/login')
  })
})