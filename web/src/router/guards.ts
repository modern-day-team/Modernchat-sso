/**
 * 路由守卫（纯函数，便于单测；router/index.ts 只做接线）。
 *
 * 规则（与既有行为一致，但补上了未完成的懒加载）：
 * - /admin*：未登录 → /login?redirect=；已登录但 user 尚未拉回 → 先 fetchMe；
 *   非站长 → 门户。fetchMe 失败（网络抖动）时不再放行，而是留在门户并带一个可重试的错误
 *   （准则 5：错误可重试，不能把「拉不到角色」误判成「不是站长」再静默跳走）。
 * - 门户 /：未登录 → /login。
 * - /login /register：已登录 → 门户。
 */
import type { User } from '@/types'

export interface AuthSnapshot {
  isLoggedIn: boolean
  user: User | null
  fetchMe: () => Promise<void>
}

export type GuardDecision =
  | { kind: 'allow' }
  | { kind: 'redirect'; name: string; query?: Record<string, string> }
  | { kind: 'error'; message: string }

export async function resolveAdminAccess(auth: AuthSnapshot, fullPath: string): Promise<GuardDecision> {
  if (!auth.isLoggedIn) return { kind: 'redirect', name: 'login', query: { redirect: fullPath } }
  // user 是内存态：刷新后为空，懒加载一次再判角色
  if (!auth.user) {
    try {
      await auth.fetchMe()
    } catch {
      return { kind: 'redirect', name: 'home', query: { error: 'admin.authCheckFailed' } }
    }
  }
  if (!auth.user) {
    // fetchMe 静默失败（401 已由 client 清理）：按未登录处理
    return auth.isLoggedIn
      ? { kind: 'redirect', name: 'home', query: { error: 'admin.authCheckFailed' } }
      : { kind: 'redirect', name: 'login', query: { redirect: fullPath } }
  }
  if (auth.user.role !== 'admin') return { kind: 'redirect', name: 'home' }
  return { kind: 'allow' }
}

export function resolvePublicAccess(
  auth: Pick<AuthSnapshot, 'isLoggedIn'>,
  target: { name: string | null | undefined; path: string },
): GuardDecision {
  if (target.name === 'home' && !auth.isLoggedIn) return { kind: 'redirect', name: 'login' }
  if ((target.name === 'login' || target.name === 'register') && auth.isLoggedIn) {
    return { kind: 'redirect', name: 'home' }
  }
  return { kind: 'allow' }
}

/** 登录后的回跳地址：只接受站内绝对路径（防开放重定向） */
export function safeRedirect(raw: unknown, fallback = '/'): string {
  return typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//') ? raw : fallback
}