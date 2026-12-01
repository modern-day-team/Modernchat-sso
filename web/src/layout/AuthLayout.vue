<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import AppMark from '@/components/common/AppMark.vue'
import AuthScene from '@/components/common/AuthScene.vue'
import QuickPrefs from '@/components/auth/QuickPrefs.vue'

/**
 * 认证四页（/login、/register、/forgot、/reset）的唯一外壳，替代原来的 AuthSplit 分屏。
 *
 * 骨架对齐基准 views/AuthView.vue:401-709：
 * - 背景 AuthScene（单色基色 + 压暗层），右上角 QuickPrefs（语言/主题图标按钮）
 * - 内容 = .mc-container--narrow 单列卡片；卡片内依次是「居中品牌行 → 标题 → 页面插槽」
 * - 四个页面只替换插槽内容；标题字号、卡片外观、链接行层级（主链接品牌色、辅助链接弱一档）
 *   都来自这里或页面的共享样式块
 *
 * 本壳只负责视觉与结构；页面自己拥有 <main> 语义（写在插槽里）。
 */
defineProps<{
  title: string
  /** 可选：标题下的说明（登录副标题、找回密码提示等） */
  subtitle?: string
}>()

const { t } = useI18n()
</script>

<template>
  <div class="auth-page">
    <AuthScene />

    <div class="auth-top">
      <QuickPrefs />
    </div>

    <main class="mc-container mc-container--narrow auth-shell">
      <section class="auth-card">
        <div class="auth-card__brand">
          <AppMark />
          <span class="auth-card__product">{{ t('app.name') }}</span>
        </div>

        <h1 class="auth-card__title">{{ title }}</h1>
        <p v-if="subtitle" class="auth-card__subtitle">{{ subtitle }}</p>

        <slot />
      </section>

      <footer class="auth-foot">
        <span>{{ t('app.name') }}</span>
        <span class="auth-foot__sep" aria-hidden="true">|</span>
        <span>{{ t('auth.splitFoot') }}</span>
      </footer>
    </main>
  </div>
</template>

<style>
/* ===== Page: content high on narrow screens, centred from 480px ===== */
.auth-page {
  position: relative;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  padding: 64px var(--mc-gutter) 32px;
  overflow-y: auto;
}

@media (min-width: 480px) {
  .auth-page {
    justify-content: center;
    padding-block: 32px 48px;
  }
}

/* ===== Top-right prefs: a light pill floating above the scene ===== */
.auth-top {
  position: fixed;
  top: var(--mc-sp-4);
  right: var(--mc-gutter);
  z-index: 2;
  display: flex;
  align-items: center;
  padding: var(--mc-sp-1);
  border-radius: var(--mc-radius-md);
  background: var(--td-bg-color-container);
  border: 1px solid var(--mc-hairline);
  box-shadow: var(--mc-elev-1);
}

/* ===== Card ===== */
.auth-shell {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-4);
}

.auth-card {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-4);
  width: 100%;
  padding: var(--mc-sp-6) var(--mc-sp-5) var(--mc-sp-4);
  background: var(--td-bg-color-container);
  border: 1px solid var(--mc-hairline);
  border-radius: var(--mc-radius-lg);
  box-shadow: var(--mc-elev-1);
}

@media (min-width: 480px) {
  .auth-card {
    padding: var(--mc-sp-8) var(--mc-sp-6) var(--mc-sp-6);
    box-shadow: var(--mc-elev-2);
  }
}

.auth-card__brand {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--mc-sp-2);
}

.auth-card__product {
  font-size: var(--mc-fs-emphasis);
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--td-text-color-secondary);
}

.auth-card__title {
  margin: 0;
  font-size: var(--mc-fs-heading);
  font-weight: 600;
  line-height: var(--mc-lh-tight);
  letter-spacing: -0.02em;
  text-align: center;
}

.auth-card__subtitle {
  margin: calc(var(--mc-sp-2) * -1) 0 0;
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
  color: var(--td-text-color-secondary);
  text-align: center;
}

/* ===== Footer: brand name + note, separated by " | " ===== */
.auth-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--mc-sp-2);
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
  color: var(--td-text-color-secondary);
}

.auth-foot__sep {
  opacity: 0.5;
}

/* ===== Shared form / notice / link styles =====
   Shared by the four auth pages, the portal and admin panels (no per-page copies).
   Sections: form column, field, field error, error banner, notice, links. */
.auth-form {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-4);
}

.auth-field {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-1);
}

/* Field error: right under the field, red, persistent (the page adds role=alert) */
.auth-field__error {
  margin: 0;
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
  color: var(--td-error-color);
}

/* Whole-form error after a failed submit: banner next to the submit button */
.auth-alert {
  margin: 0;
  padding: var(--mc-sp-2) var(--mc-sp-3);
  border-radius: var(--mc-radius-sm);
  background: color-mix(in srgb, var(--td-error-color) 12%, transparent);
  color: var(--td-error-color);
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
}

/* Notice (registration closed / reset email sent / success) */
.auth-notice {
  margin: 0;
  padding: var(--mc-sp-2) var(--mc-sp-3);
  border-radius: var(--mc-radius-sm);
  background: var(--td-bg-color-secondarycontainer);
  border: 1px solid var(--mc-hairline);
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
  color: var(--td-text-color-secondary);
}

.auth-notice--success {
  color: var(--td-success-color);
  border-color: color-mix(in srgb, var(--td-success-color) 40%, transparent);
  background: color-mix(in srgb, var(--td-success-color) 12%, transparent);
}

/* Link row: above the divider; primary brand + medium weight, secondary weaker */
.auth-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--mc-sp-2) var(--mc-sp-4);
  padding-top: var(--mc-sp-4);
  border-top: 1px solid var(--mc-hairline);
  font-size: var(--mc-fs-body);
  color: var(--td-text-color-secondary);
}

.auth-links a,
.auth-link-btn {
  color: var(--td-brand-color);
  font-weight: 500;
  font-size: inherit;
  font-family: inherit;
}

/* Secondary link (forgot password): one step weaker text colour + regular weight */
.auth-links__aux {
  margin: 0;
  text-align: center;
  font-size: var(--mc-fs-sm);
}

.auth-links__aux a {
  color: var(--td-text-color-secondary);
  font-weight: 400;
}

/* Action rather than navigation: keep button semantics and keyboard access */
.auth-link-btn {
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
}

.auth-links a:hover,
.auth-link-btn:hover,
.auth-links__aux a:hover {
  text-decoration: underline;
}

.auth-link-btn:focus-visible,
.auth-links a:focus-visible,
.auth-links__aux a:focus-visible {
  border-radius: var(--mc-radius-sm);
  box-shadow: 0 0 0 2px var(--mc-brand-ring);
  outline: none;
}
</style>