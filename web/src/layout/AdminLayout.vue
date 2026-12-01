<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

import AppShell from '@/layout/AppShell.vue'
import { ADMIN_NAV } from '@/router'
import { useAuthStore } from '@/stores/auth'

/**
 * 后台统一布局：桌面左侧边栏 + 内容区（router-view）；<768px 侧边栏转顶部横向页签。
 *
 * - 导航项来自路由表（router/index.ts 的 ADMIN_NAV），不再在布局里硬编码路径
 * - 顶部：当前站长标识 + 「返回门户」文字链接；桌面侧栏底部再放一处同样的入口
 * - 页签/侧栏都用 router-link，激活项带 aria-current；焦点环一律 --mc-brand-ring
 * - 守卫在 router/index.ts（/admin* 需 admin 角色），本组件不重复鉴权
 */
const { t } = useI18n()
const route = useRoute()
const auth = useAuthStore()

const navItems = ADMIN_NAV.map((item) => ({
  ...item,
  to: item.path ? `/admin/${item.path}` : '/admin',
}))

const initial = computed(() => auth.user?.nickname?.slice(0, 1) || auth.user?.username?.slice(0, 1) || '?')
const currentName = computed(() => auth.user?.nickname || auth.user?.username || '')
</script>

<template>
  <AppShell>
    <div class="mc-container admin-layout">
      <!-- Top bar: current admin + back to the portal -->
      <header class="admin-bar mc-row mc-row--between">
        <div class="admin-bar__user">
          <span class="admin-bar__avatar" aria-hidden="true">{{ initial }}</span>
          <span class="admin-bar__name">{{ currentName }}</span>
          <span class="admin-bar__role">{{ t('admin.roleAdmin') }}</span>
        </div>
        <router-link to="/" class="admin-bar__portal">{{ t('admin.nav.backPortal') }}</router-link>
      </header>

      <!-- Narrow screens: horizontal tabs at the top -->
      <nav class="admin-layout__tabs" role="tablist" :aria-label="t('admin.nav.aria')">
        <router-link
          v-for="item in navItems"
          :key="item.name"
          :to="item.to"
          role="tab"
          class="admin-layout__tab"
          :class="{ 'admin-layout__tab--active': route.name === item.name }"
          :aria-selected="route.name === item.name"
          :aria-current="route.name === item.name ? 'page' : undefined"
        >
          {{ t(item.key) }}
        </router-link>
      </nav>

      <div class="admin-layout__body">
        <!-- Desktop: left sidebar -->
        <aside class="admin-layout__side">
          <nav class="admin-layout__nav-list" role="tablist" :aria-label="t('admin.nav.aria')">
            <router-link
              v-for="item in navItems"
              :key="item.name"
              :to="item.to"
              role="tab"
              class="admin-layout__nav"
              :class="{ 'admin-layout__nav--active': route.name === item.name }"
              :aria-selected="route.name === item.name"
              :aria-current="route.name === item.name ? 'page' : undefined"
            >
              {{ t(item.key) }}
            </router-link>
          </nav>
          <router-link to="/" class="admin-layout__back">{{ t('admin.nav.backPortal') }}</router-link>
        </aside>

        <main class="admin-layout__content">
          <router-view />
        </main>
      </div>
    </div>
  </AppShell>
</template>

<style scoped>
.admin-layout {
  padding-block: var(--mc-sp-4) var(--mc-sp-10);
}

/* ===== Top bar ===== */
.admin-bar {
  gap: var(--mc-sp-3);
  padding-bottom: var(--mc-sp-3);
}

.admin-bar__user {
  display: inline-flex;
  align-items: center;
  gap: var(--mc-sp-2);
  min-width: 0;
}

.admin-bar__avatar {
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--mc-brand-soft);
  color: var(--td-brand-color);
  font-size: var(--mc-fs-sm);
  font-weight: 600;
}

.admin-bar__name {
  font-size: var(--mc-fs-body);
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.admin-bar__role {
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
}

.admin-bar__portal {
  font-size: var(--mc-fs-sm);
  color: var(--mc-text-faint);
}

.admin-bar__portal:hover {
  color: var(--td-brand-color);
}

/* ===== Body ===== */
.admin-layout__body {
  display: flex;
  gap: var(--mc-sp-6);
  align-items: flex-start;
}

.admin-layout__side {
  display: flex;
  flex-direction: column;
  width: 200px;
  flex-shrink: 0;
  position: sticky;
  top: var(--mc-sp-4);
}

.admin-layout__nav-list {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-1);
}

.admin-layout__nav {
  display: block;
  padding: var(--mc-sp-2) var(--mc-sp-3);
  border-radius: var(--mc-radius-md);
  font-size: var(--mc-fs-body);
  color: var(--td-text-color-secondary);
  text-decoration: none;
  transition:
    background-color var(--mc-dur-instant) var(--mc-ease-out),
    color var(--mc-dur-instant) var(--mc-ease-out);
}

.admin-layout__nav:hover {
  background: var(--td-bg-color-container-hover);
  color: var(--td-text-color-primary);
}

.admin-layout__nav--active {
  background: var(--mc-brand-soft);
  color: var(--td-brand-color);
  font-weight: 600;
}

.admin-layout__back {
  margin-top: var(--mc-sp-4);
  padding: var(--mc-sp-2) var(--mc-sp-3);
  font-size: var(--mc-fs-sm);
  color: var(--mc-text-faint);
  text-decoration: none;
  border-top: 1px solid var(--mc-hairline);
}

.admin-layout__back:hover {
  color: var(--td-brand-color);
}

.admin-layout__nav:focus-visible,
.admin-layout__tab:focus-visible,
.admin-layout__back:focus-visible,
.admin-bar__portal:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px var(--mc-brand-ring);
  border-radius: var(--mc-radius-sm);
}

.admin-layout__content {
  flex: 1;
  min-width: 0;
}

/* ===== Narrow: sidebar hidden, top tabs instead (>= 768 keeps it) ===== */
.admin-layout__tabs {
  display: none;
}

@media (max-width: 767px) {
  .admin-layout__side {
    display: none;
  }

  .admin-layout__tabs {
    display: flex;
    gap: var(--mc-sp-1);
    margin-bottom: var(--mc-sp-5);
    border-bottom: 1px solid var(--mc-hairline);
    overflow-x: auto;
  }

  .admin-layout__tab {
    min-height: var(--mc-ctl-lg);
    display: inline-flex;
    align-items: center;
    padding: 0 var(--mc-sp-3);
    font-size: var(--mc-fs-sm);
    color: var(--td-text-color-secondary);
    text-decoration: none;
    white-space: nowrap;
    border-bottom: 2px solid transparent;
  }

  .admin-layout__tab--active {
    color: var(--td-brand-color);
    font-weight: 600;
    border-bottom-color: var(--td-brand-color);
  }
}

@media (prefers-reduced-motion: reduce) {
  .admin-layout__nav {
    transition: none;
  }
}
</style>