import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

import { useAuthStore } from '@/stores/auth'
import { resolveAdminAccess, resolvePublicAccess } from './guards'

/**
 * 后台侧边栏/页签的导航项：AdminLayout 直接从这张表生成，不再在布局里硬编码路径。
 * path 是相对 /admin 的子路径。
 */
export interface AdminNavItem {
  path: string
  name: string
  key: string
}

export const ADMIN_NAV: readonly AdminNavItem[] = [
  { path: '', name: 'admin', key: 'admin.nav.users' },
  { path: 'settings', name: 'admin-settings', key: 'admin.nav.settings' },
  { path: 'update', name: 'admin-update', key: 'admin.nav.update' },
]

const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: () => import('@/views/PortalView.vue') },
  { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue') },
  { path: '/register', name: 'register', component: () => import('@/views/RegisterView.vue') },
  // 忘记/重置不设登录守卫：登录态过期时也能走完流程
  { path: '/forgot', name: 'forgot', component: () => import('@/views/ForgotView.vue') },
  // 独立路由只为邮件链接里的 ?token=；页面渲染的是 Forgot 流程的第 2 步（同一段代码）
  { path: '/reset', name: 'reset', component: () => import('@/views/ResetView.vue') },
  {
    // 后台统一布局：桌面左侧边栏，窄屏顶部页签
    path: '/admin',
    component: () => import('@/layout/AdminLayout.vue'),
    children: [
      { path: '', name: 'admin', component: () => import('@/views/admin/AdminUsersView.vue') },
      { path: 'settings', name: 'admin-settings', component: () => import('@/views/admin/AdminSettingsView.vue') },
      { path: 'update', name: 'admin-update', component: () => import('@/views/admin/AdminUpdateView.vue') },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

/** 登录态守卫：规则全部在 guards.ts（纯函数、有单测），这里只做接线与重定向 */
router.beforeEach(async (to) => {
  const auth = useAuthStore()
  const snapshot = {
    isLoggedIn: auth.isLoggedIn,
    user: auth.user,
    fetchMe: () => auth.fetchMe(),
  }
  const decision = to.path.startsWith('/admin')
    ? await resolveAdminAccess(snapshot, to.fullPath)
    : resolvePublicAccess(snapshot, { name: typeof to.name === 'string' ? to.name : '', path: to.path })

  if (decision.kind === 'allow') return true
  if (decision.kind === 'error') return { name: 'home', query: { error: decision.message } }
  return { name: decision.name, query: decision.query }
})

export default router