<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import UiButton from '@/components/ui/UiButton.vue'
import UiTag from '@/components/ui/UiTag.vue'
import { useAuthStore } from '@/stores/auth'

/**
 * 当前身份卡（对齐基准 common/AvatarBadge.vue 的头像徽章写法：圆形首字母徽章 + 名字 + 副行）。
 *
 * 状态：
 * - loading：骨架行
 * - error：内联错误 + 重试（基准 AdminView.vue:264-269 的写法）
 * - 正常：头像、昵称、@用户名、角色标签、邮箱验证状态、注册时间（tabular-nums）
 */
defineProps<{
  loading: boolean
  error: string
}>()

const emit = defineEmits<{ retry: [] }>()

const { t } = useI18n()
const auth = useAuthStore()

const initial = computed(() => auth.user?.nickname?.charAt(0)?.toUpperCase() || auth.user?.username?.charAt(0)?.toUpperCase() || '?')
const joined = computed(() => (auth.user?.createdAt ? new Date(auth.user.createdAt).toLocaleDateString() : ''))
</script>

<template>
  <section class="mc-panel identity" :aria-busy="loading">
    <h2 class="mc-panel__title">{{ t('home.identity') }}</h2>

    <div v-if="loading" class="identity__skeleton" role="status" :aria-label="t('common.loading')">
      <span class="identity__skeleton-avatar" />
      <span class="identity__skeleton-line" />
    </div>

    <div v-else-if="error" class="identity__error" role="alert">
      <p>{{ error }}</p>
      <UiButton variant="outline" size="small" @click="emit('retry')">{{ t('common.retry') }}</UiButton>
    </div>

    <template v-else-if="auth.user">
      <div class="identity__head">
        <span class="identity__avatar" :style="{ background: auth.user.avatarColor }" aria-hidden="true">
          {{ initial }}
        </span>
        <div class="identity__meta">
          <div class="identity__name">{{ auth.user.nickname }}</div>
          <div class="identity__handle">@{{ auth.user.username }}</div>
        </div>
        <UiTag :theme="auth.user.role === 'admin' ? 'primary' : 'default'">
          {{ auth.user.role === 'admin' ? t('admin.roleAdmin') : t('admin.roleUser') }}
        </UiTag>
      </div>

      <dl class="identity__facts">
        <div class="identity__fact">
          <dt>{{ t('home.email') }}</dt>
          <dd>
            <span v-if="auth.user.email">{{ auth.user.email }}</span>
            <span v-else class="identity__muted">{{ t('home.noEmail') }}</span>
            <UiTag v-if="auth.user.email" :theme="auth.user.emailVerified ? 'success' : 'default'" variant="outline">
              {{ auth.user.emailVerified ? t('home.verified') : t('home.unverified') }}
            </UiTag>
          </dd>
        </div>
        <div class="identity__fact">
          <dt>{{ t('home.createdAt') }}</dt>
          <dd class="identity__num">{{ joined }}</dd>
        </div>
      </dl>

      <p class="identity__hint">{{ t('home.hint') }}</p>
    </template>
  </section>
</template>

<style scoped>
.identity {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-4);
}

.identity__head {
  display: flex;
  align-items: center;
  gap: var(--mc-sp-3);
}

.identity__avatar {
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  color: var(--td-text-color-anti);
  font-size: var(--mc-fs-heading);
  font-weight: 600;
}

.identity__meta {
  flex: 1;
  min-width: 0;
}

.identity__name {
  font-size: var(--mc-fs-title);
  font-weight: 600;
  line-height: var(--mc-lh-snug);
  overflow-wrap: anywhere;
}

.identity__handle {
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
  overflow-wrap: anywhere;
}

.identity__facts {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-2);
  border-top: 1px solid var(--mc-hairline);
  padding-top: var(--mc-sp-3);
}

.identity__fact {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mc-sp-3);
  font-size: var(--mc-fs-body);
}

.identity__fact dt {
  color: var(--td-text-color-secondary);
  flex-shrink: 0;
}

.identity__fact dd {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: var(--mc-sp-2);
  min-width: 0;
  overflow-wrap: anywhere;
}

/* Registered: tabular-nums, not monospace */
.identity__num {
  font-variant-numeric: tabular-nums;
  color: var(--td-text-color-secondary);
}

.identity__muted,
.identity__hint {
  color: var(--td-text-color-secondary);
}

.identity__hint {
  margin: 0;
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
}

.identity__error {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--mc-sp-2);
}

.identity__error p {
  margin: 0;
  color: var(--td-error-color);
  font-size: var(--mc-fs-body);
}

/* Skeleton: opacity only, static under reduced motion */
.identity__skeleton {
  display: flex;
  align-items: center;
  gap: var(--mc-sp-3);
}

.identity__skeleton-avatar,
.identity__skeleton-line {
  background: var(--td-bg-color-secondarycontainer);
  border-radius: var(--mc-radius-md);
  animation: identity-pulse var(--mc-dur-pulse) var(--mc-ease-in-out) infinite;
}

.identity__skeleton-avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
}

.identity__skeleton-line {
  flex: 1;
  height: 16px;
}

@keyframes identity-pulse {
  50% {
    opacity: 0.55;
  }
}

@media (prefers-reduced-motion: reduce) {
  .identity__skeleton-avatar,
  .identity__skeleton-line {
    animation: none;
  }
}
</style>