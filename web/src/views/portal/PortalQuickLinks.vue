<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { useAuthStore } from '@/stores/auth'

/**
 * 快捷入口 + 版本号。
 * - 后台入口只在 role === 'admin' 时渲染（原 HomeView.vue:244 的口径）
 * - 版本号行用正文的 tabular-nums（main.css 的 body 已设），颜色弱一档但仍是正文可读色，
 *   不用 placeholder 色、不用等宽字体（版本号不是代码/凭据）
 * - settings-failed：站点策略读取失败时在这里给出说明（换绑邮箱会要求验证码）
 */
const props = defineProps<{
  version: string
  requireEmailVerify: boolean
  settingsFailed: boolean
}>()

const { t } = useI18n()
const auth = useAuthStore()

const isAdmin = computed(() => auth.user?.role === 'admin')
</script>

<template>
  <section class="mc-panel quick">
    <h2 class="mc-panel__title">{{ t('home.quickLinks') }}</h2>

    <nav class="quick__list" :aria-label="t('home.quickLinks')">
      <router-link v-if="isAdmin" to="/admin" class="quick__item">
        <span class="quick__icon" aria-hidden="true"><i class="i-lucide-shield" /></span>
        <span class="quick__text">{{ t('home.adminConsole') }}</span>
        <i class="quick__chev i-lucide-chevron-right" aria-hidden="true" />
      </router-link>
      <a href="/app/" class="quick__item">
        <span class="quick__icon" aria-hidden="true"><i class="i-lucide-messages-square" /></span>
        <span class="quick__text">ModernChat</span>
        <i class="quick__chev i-lucide-chevron-right" aria-hidden="true" />
      </a>
    </nav>

    <p v-if="props.settingsFailed" class="quick__hint" role="status">{{ t('home.securityLoadFailed') }}</p>

    <p v-if="version" class="quick__version">{{ t('home.version') }} {{ version }}</p>
  </section>
</template>

<style scoped>
.quick {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-3);
}

.quick__list {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-1);
}

.quick__item {
  display: flex;
  align-items: center;
  gap: var(--mc-sp-3);
  min-height: 44px;
  padding: var(--mc-sp-1) var(--mc-sp-2);
  border-radius: var(--mc-radius-md);
  color: var(--td-text-color-primary);
  text-decoration: none;
  transition: background-color var(--mc-dur-instant) var(--mc-ease-out);
}

.quick__item:hover {
  background: var(--td-bg-color-container-hover);
}

.quick__item:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px var(--mc-brand-ring);
}

.quick__icon {
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--mc-radius-sm);
  background: var(--mc-brand-soft);
  color: var(--td-brand-color);
  font-size: 15px;
}

.quick__text {
  flex: 1;
  min-width: 0;
  font-size: var(--mc-fs-body);
}

.quick__chev {
  color: var(--mc-text-faint);
}

.quick__hint {
  margin: 0;
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
  color: var(--td-text-color-secondary);
}

.quick__version {
  margin: var(--mc-sp-2) 0 0;
  padding-top: var(--mc-sp-2);
  border-top: 1px solid var(--mc-hairline);
  font-size: var(--mc-fs-caption);
  font-variant-numeric: tabular-nums;
  color: var(--td-text-color-secondary);
}

@media (prefers-reduced-motion: reduce) {
  .quick__item {
    transition: none;
  }
}
</style>