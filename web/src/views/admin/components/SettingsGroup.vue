<script setup lang="ts">
/**
 * 站点设置里的「分组卡」：图标 + 标题 + 描述 + 内容插槽。
 * 纯展示组件，状态全部由父级（AdminSettingsView）持有；这里只负责视觉一致性。
 */
withDefaults(
  defineProps<{
    icon: string
    title: string
    description: string
    tone?: 'brand' | 'warning'
  }>(),
  { tone: 'brand' },
)
</script>

<template>
  <div class="settings-group">
    <div class="group-head">
      <span class="group-head__icon" :class="`group-head__icon--${tone}`" aria-hidden="true">
        <i :class="icon" />
      </span>
      <div>
        <h3 class="group-head__title">{{ title }}</h3>
        <p class="group-head__desc">{{ description }}</p>
      </div>
    </div>
    <slot />
  </div>
</template>

<style scoped>
.settings-group {
  padding: var(--mc-sp-4) 0 var(--mc-sp-2);
  border-bottom: 1px solid var(--mc-hairline);
}

.settings-group:first-child {
  padding-top: 0;
}

.settings-group:last-of-type {
  border-bottom: none;
}

.group-head {
  display: flex;
  align-items: center;
  gap: var(--mc-sp-3);
  margin-bottom: var(--mc-sp-3);
}

.group-head__icon {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--mc-radius-md);
  font-size: var(--mc-fs-title);
}

.group-head__icon--brand {
  background: var(--mc-brand-soft);
  color: var(--td-brand-color);
}

.group-head__icon--warning {
  background: var(--mc-warning-soft);
  color: var(--td-warning-color);
}

.group-head__title {
  font-size: var(--mc-fs-title);
  font-weight: 600;
  margin: 0;
}

.group-head__desc {
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
  margin: var(--mc-sp-1) 0 0;
}
</style>