<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

/**
 * 后台统一布局：桌面左侧边栏 + 内容区（router-view）；
 * 窄屏（<480px）侧边栏转顶部横向页签。
 * 守卫在 router.beforeEach（/admin* 需 admin 角色），本组件不重复鉴权。
 */
const { t } = useI18n()
const route = useRoute()

const navItems = [
  { to: '/admin', name: 'admin', key: 'admin.nav.users' },
  { to: '/admin/settings', name: 'admin-settings', key: 'admin.nav.settings' },
  { to: '/admin/update', name: 'admin-update', key: 'admin.nav.update' },
] as const
</script>

<template>
  <div class="mc-container admin-layout">
    <!-- 窄屏：顶部横向页签 -->
    <nav class="admin-layout__tabs" aria-label="admin sections">
      <router-link
        v-for="item in navItems"
        :key="item.name"
        :to="item.to"
        class="admin-layout__tab"
        :class="{ 'admin-layout__tab--active': route.name === item.name }"
      >
        {{ t(item.key) }}
      </router-link>
    </nav>

    <div class="admin-layout__body">
      <!-- 桌面：左侧边栏 -->
      <aside class="admin-layout__side">
        <router-link
          v-for="item in navItems"
          :key="item.name"
          :to="item.to"
          class="admin-layout__nav"
          :class="{ 'admin-layout__nav--active': route.name === item.name }"
          :aria-current="route.name === item.name ? 'page' : undefined"
        >
          {{ t(item.key) }}
        </router-link>
        <router-link to="/" class="admin-layout__back">{{ t('admin.nav.backPortal') }}</router-link>
      </aside>

      <main class="admin-layout__content">
        <router-view />
      </main>
    </div>
  </div>
</template>

<style scoped>
.admin-layout {
  padding-block: var(--mc-sp-6) var(--mc-sp-10);
}

.admin-layout__body {
  display: flex;
  gap: var(--mc-sp-6);
  align-items: flex-start;
}

.admin-layout__side {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-1);
  width: 220px;
  flex-shrink: 0;
  position: sticky;
  top: var(--mc-sp-6);
}

.admin-layout__nav {
  display: block;
  padding: var(--mc-sp-2) var(--mc-sp-3);
  border-radius: var(--mc-radius-md);
  font-size: var(--mc-fs-body);
  color: var(--td-text-color-secondary);
  text-decoration: none;
  transition: background-color var(--mc-dur-instant) var(--mc-ease-out), color var(--mc-dur-instant) var(--mc-ease-out);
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

.admin-layout__nav:focus-visible,
.admin-layout__tab:focus-visible,
.admin-layout__back:focus-visible {
  outline: 2px solid var(--td-brand-color);
  outline-offset: 2px;
  border-radius: var(--mc-radius-sm);
}

.admin-layout__back {
  margin-top: var(--mc-sp-4);
  padding: var(--mc-sp-2) var(--mc-sp-3);
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-placeholder);
  text-decoration: none;
  border-top: 1px solid var(--mc-hairline);
}

.admin-layout__back:hover {
  color: var(--td-brand-color);
}

/* 窄屏：隐藏侧边栏，顶部页签 */
.admin-layout__tabs {
  display: none;
}

@media (max-width: 639px) {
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
    padding: var(--mc-sp-2) var(--mc-sp-3);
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
