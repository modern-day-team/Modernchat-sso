<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'

import { settingsApi, versionApi } from '@/api'
import AppShell from '@/layout/AppShell.vue'
import { useAuthStore } from '@/stores/auth'
import PortalIdentityCard from './portal/PortalIdentityCard.vue'
import PortalProfilePanel from './portal/PortalProfilePanel.vue'
import PortalQuickLinks from './portal/PortalQuickLinks.vue'
import PortalTheme from './portal/PortalTheme.vue'
import PortalSecurityPanel from './portal/PortalSecurityPanel.vue'

/**
 * 门户 /（原 535 行的 HomeView 拆成编排 + 4 个面板）：
 * - PortalIdentityCard：当前身份（头像徽章、昵称、角色、邮箱验证状态、加载失败可重试）
 * - PortalQuickLinks：后台入口（仅 admin）、版本号（tabular-nums）
 * - PortalProfilePanel：改昵称 / 换绑邮箱（站点要求验证时带验证码）
 * - PortalTheme：外观与语言偏好
 * - PortalSecurityPanel：改密 / 退出（危险动作走统一确认）
 *
 * 编排层只负责：拉版本号与站点公开开关，然后交给四个面板。
 */
const { t } = useI18n()
const route = useRoute()
const auth = useAuthStore()

/** 身份卡的状态由编排层驱动（它持有 fetchMe 的调用权） */
const identityLoading = ref(true)
const identityError = ref('')

const version = ref('')
const requireEmailVerify = ref(false)
/** 站点开关读取失败：换绑一律带验证码（后端要求时不会因缺码而白试） */
const settingsFailed = ref(false)

/** 拉最新资料；401 由 client 统一清理并带回登录页。失败时身份卡显示错误态 + 重试 */
async function loadIdentity() {
  identityLoading.value = true
  identityError.value = ''
  try {
    await auth.fetchMe()
    if (!auth.user) identityError.value = t('home.loadFailed')
  } catch {
    identityError.value = t('home.loadFailed')
  } finally {
    identityLoading.value = false
  }
}

onMounted(async () => {
  void loadIdentity()
  try {
    version.value = (await versionApi.get()).version
  } catch {
    version.value = ''
  }
  try {
    requireEmailVerify.value = (await settingsApi.get()).requireEmailVerify
  } catch {
    settingsFailed.value = true
    requireEmailVerify.value = true
  }
})

/** 守卫在拉不到角色时带 ?error= 回来：门户顶部给出持久提示（可回 admin 重试） */
const guardError = computed(() => (typeof route.query.error === 'string' ? t(route.query.error) : ''))
</script>

<template>
  <AppShell>
    <div class="mc-page">
      <header class="mc-page-head">
        <div>
          <h1 class="mc-page-head__title">{{ t('home.title') }}</h1>
          <p class="mc-page-head__desc">{{ t('home.subtitle') }}</p>
        </div>
      </header>

      <p v-if="guardError" class="portal-alert" role="alert">{{ guardError }}</p>

      <div class="portal-grid">
        <PortalIdentityCard :loading="identityLoading" :error="identityError" @retry="loadIdentity" />
        <PortalQuickLinks
          :version="version"
          :require-email-verify="requireEmailVerify"
          :settings-failed="settingsFailed"
        />
        <PortalProfilePanel :require-email-verify="requireEmailVerify" :settings-failed="settingsFailed" />
        <PortalTheme />
        <PortalSecurityPanel />
      </div>
    </div>
  </AppShell>
</template>

<style scoped>
.portal-grid {
  display: grid;
  gap: var(--mc-gutter-y) var(--mc-gutter);
  grid-template-columns: repeat(var(--mc-cols), minmax(0, 1fr));
}

.portal-grid > * {
  grid-column: span var(--mc-cols);
  min-width: 0;
}

@media (min-width: 768px) {
  .portal-grid > :nth-child(1) {
    grid-column: span 5;
  }
  .portal-grid > :nth-child(2) {
    grid-column: span 3;
  }
  .portal-grid > :nth-child(3) {
    grid-column: span 4;
  }
  .portal-grid > :nth-child(4) {
    grid-column: span 3;
  }
  .portal-grid > :nth-child(5) {
    grid-column: span 5;
  }
}

.portal-alert {
  margin: 0;
  padding: var(--mc-sp-2) var(--mc-sp-3);
  border-radius: var(--mc-radius-md);
  background: var(--mc-warning-soft);
  color: var(--td-warning-color);
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
}
</style>