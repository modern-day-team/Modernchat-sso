<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/**
 * 登录后应用的通用外框：品牌头（回门户）+ 居中内容 + 页脚。
 * 只包住需要「头/尾」的路由（门户 /、后台 /admin）；认证四页用 AuthLayout。
 *
 * 品牌头/页脚/格子背景原先写在 App.vue 里（App.vue:8-47 的硬编码中文），
 * 现在搬到这里并全部走 i18n；App.vue 只剩挂载点与 router-view。
 */
const { t } = useI18n()
</script>

<template>
  <div class="app-shell">
    <header class="app-shell__header mc-container mc-row mc-row--between">
      <router-link to="/" class="app-shell__brand" :aria-label="t('app.name')">
        <span class="app-shell__mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V16A2.5 2.5 0 0 1 4 13.5v-7Z" />
            <path d="M9 9.5h6M9 12.5h4" />
          </svg>
        </span>
        <span class="app-shell__name">Modernchat <b>SSO</b></span>
      </router-link>
      <span class="app-shell__tagline">{{ t('app.tagline') }}</span>
    </header>

    <main class="app-shell__main">
      <slot />
    </main>

    <footer class="app-shell__footer mc-container">
      <span>{{ t('app.name') }}</span>
      <span class="app-shell__dot" aria-hidden="true">|</span>
      <span>{{ t('app.footNote') }}</span>
    </footer>
  </div>
</template>

<style scoped>
.app-shell {
  position: relative;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: var(--td-bg-color-page);
  /* Background: brand glow + square grid (edge = 2 x gutter, same rhythm as padding) */
  background-image:
    radial-gradient(60% 45% at 50% 0%, var(--mc-brand-soft), transparent 70%),
    linear-gradient(var(--mc-app-pattern) 1px, transparent 1px),
    linear-gradient(90deg, var(--mc-app-pattern) 1px, transparent 1px);
  background-size:
    100% 100%,
    calc(var(--mc-gutter) * 2) calc(var(--mc-gutter) * 2),
    calc(var(--mc-gutter) * 2) calc(var(--mc-gutter) * 2);
  background-position:
    center top,
    -1px -1px,
    -1px -1px;
}

.app-shell__header {
  position: relative;
  z-index: 1;
  padding-block: var(--mc-gutter);
}

.app-shell__brand {
  display: inline-flex;
  align-items: center;
  gap: var(--mc-sp-2);
  padding: var(--mc-sp-1);
  margin: calc(var(--mc-sp-1) * -1);
  border-radius: var(--mc-radius-md);
  color: var(--td-text-color-primary);
  text-decoration: none;
  transition: background-color var(--mc-dur-instant) var(--mc-ease-out);
}

.app-shell__brand:hover {
  background: var(--td-bg-color-container-hover);
}

.app-shell__brand:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px var(--mc-brand-ring);
}

.app-shell__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--mc-ctl-lg);
  height: var(--mc-ctl-lg);
  border-radius: var(--mc-radius-md);
  background: var(--td-brand-color);
  color: var(--td-text-color-anti);
  box-shadow: var(--mc-elev-1);
}

.app-shell__name {
  font-size: var(--mc-fs-emphasis);
  font-weight: 500;
  line-height: var(--mc-lh-snug);
  letter-spacing: -0.01em;
}

.app-shell__name b {
  color: var(--td-brand-color);
  font-weight: 600;
}

.app-shell__tagline {
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-snug);
  color: var(--td-text-color-secondary);
}

/* Horizontal padding lives in page containers (--mc-gutter) */
.app-shell__main {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
}

.app-shell__footer {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--mc-sp-2);
  padding-block: var(--mc-sp-4) var(--mc-sp-5);
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
  color: var(--td-text-color-secondary);
}

.app-shell__dot {
  opacity: 0.5;
}

@media (max-width: 479px) {
  .app-shell__tagline {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .app-shell__brand {
    transition: none;
  }
}
</style>