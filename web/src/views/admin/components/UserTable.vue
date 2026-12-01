<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import UiButton from '@/components/ui/UiButton.vue'
import UiTag from '@/components/ui/UiTag.vue'
import type { User } from '@/types'
import { isBanned } from './userFilters'

/**
 * 账号表格。
 * - ≥768px：原生 <table>（语义完整、可排序的读屏体验）
 * - <768px：降级为卡片列表（不再靠横向拖拽才能看到操作列）
 * - 四种状态：加载中 / 错误可重试 / 空（带说明）/ 正常
 *
 * 危险操作（封禁/解封/重置密码/改角色）只 emit，具体确认与调用在 AdminUsersView。
 */
const props = defineProps<{
  users: User[]
  loading: boolean
  error: string
}>()

const emit = defineEmits<{
  ban: [user: User]
  unban: [user: User]
  resetPassword: [user: User]
  toggleRole: [user: User]
  retry: []
}>()

const { t } = useI18n()

const rows = computed(() => props.users.map((u) => ({ u, banned: isBanned(u) })))
const dateOf = (v: string) => new Date(v).toLocaleDateString()
const initialOf = (u: User) => u.nickname?.charAt(0)?.toUpperCase() || u.username?.charAt(0)?.toUpperCase() || '?'
const roleLabel = (u: User) => (u.role === 'admin' ? t('admin.roleAdmin') : t('admin.roleUser'))
const roleAction = (u: User) => (u.role === 'admin' ? t('admin.setUser') : t('admin.setAdmin'))
</script>

<template>
  <div class="users">
    <!-- Loading -->
    <div v-if="loading" class="users__state" role="status">
      <span class="users__skeleton" aria-hidden="true" />
      <span class="users__skeleton" aria-hidden="true" />
      <span class="users__skeleton" aria-hidden="true" />
      <span class="sr-only">{{ t('common.loading') }}</span>
    </div>

    <!-- Error: inline + retry -->
    <div v-else-if="error" class="users__state users__state--error" role="alert">
      <p>{{ error }}</p>
      <UiButton variant="outline" size="small" @click="emit('retry')">{{ t('admin.retry') }}</UiButton>
    </div>

    <!-- Empty -->
    <div v-else-if="rows.length === 0" class="users__state users__state--empty">
      <p class="users__empty-title">{{ t('admin.empty') }}</p>
      <p class="users__empty-hint">{{ t('admin.emptyHint') }}</p>
    </div>

    <template v-else>
      <!-- >= 768px: native table -->
      <div class="users__table-wrap">
        <table class="users__table">
          <thead>
            <tr>
              <th scope="col">{{ t('admin.colId') }}</th>
              <th scope="col">{{ t('admin.colUser') }}</th>
              <th scope="col">{{ t('admin.colEmail') }}</th>
              <th scope="col">{{ t('admin.colEmailVerified') }}</th>
              <th scope="col">{{ t('admin.colRole') }}</th>
              <th scope="col">{{ t('admin.colStatus') }}</th>
              <th scope="col">{{ t('admin.colBanReason') }}</th>
              <th scope="col">{{ t('admin.colJoined') }}</th>
              <th scope="col" class="users__col-actions">{{ t('admin.colActions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="{ u, banned } in rows" :key="u.id">
              <td class="users__num">{{ u.id }}</td>
              <td>
                <span class="users__user">
                  <span class="users__avatar" aria-hidden="true">{{ initialOf(u) }}</span>
                  <span class="users__user-meta">
                    <b>{{ u.nickname }}</b>
                    <small>@{{ u.username }}</small>
                  </span>
                </span>
              </td>
              <td class="users__muted">{{ u.email || '—' }}</td>
              <td>
                <UiTag v-if="u.emailVerified" theme="success" variant="outline">{{ t('admin.verified') }}</UiTag>
                <UiTag v-else-if="u.email" theme="default" variant="outline">{{ t('admin.unverified') }}</UiTag>
                <span v-else class="users__na">—</span>
              </td>
              <td>
                <UiTag :theme="u.role === 'admin' ? 'primary' : 'default'">{{ roleLabel(u) }}</UiTag>
              </td>
              <td>
                <UiTag :theme="banned ? 'danger' : 'success'">{{ banned ? t('admin.banned') : t('admin.active') }}</UiTag>
              </td>
              <td class="users__muted users__reason">{{ u.banReason || '—' }}</td>
              <td class="users__num users__muted">{{ dateOf(u.createdAt) }}</td>
              <td>
                <div class="users__actions">
                  <UiButton v-if="u.role !== 'admin'" variant="text" size="small" theme="danger" @click="emit('ban', u)">
                    {{ t('admin.ban') }}
                  </UiButton>
                  <UiButton v-if="banned" variant="text" size="small" @click="emit('unban', u)">
                    {{ t('admin.unban') }}
                  </UiButton>
                  <UiButton variant="text" size="small" @click="emit('resetPassword', u)">
                    {{ t('admin.resetPwd') }}
                  </UiButton>
                  <UiButton variant="text" size="small" @click="emit('toggleRole', u)">
                    {{ roleAction(u) }}
                  </UiButton>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- < 768px: card list -->
      <ul class="users__cards">
        <li v-for="{ u, banned } in rows" :key="u.id" class="users__card">
          <div class="users__card-head">
            <span class="users__avatar" aria-hidden="true">{{ initialOf(u) }}</span>
            <div class="users__user-meta">
              <b>{{ u.nickname }}</b>
              <small>@{{ u.username }} | #{{ u.id }}</small>
            </div>
            <UiTag :theme="banned ? 'danger' : 'success'">{{ banned ? t('admin.banned') : t('admin.active') }}</UiTag>
          </div>
          <dl class="users__card-facts">
            <div>
              <dt>{{ t('admin.colRole') }}</dt>
              <dd>{{ roleLabel(u) }}</dd>
            </div>
            <div>
              <dt>{{ t('admin.colEmail') }}</dt>
              <dd>{{ u.email || '—' }}
                <UiTag v-if="u.emailVerified" theme="success" variant="outline">{{ t('admin.verified') }}</UiTag>
                <UiTag v-else-if="u.email" theme="default" variant="outline">{{ t('admin.unverified') }}</UiTag>
              </dd>
            </div>
            <div>
              <dt>{{ t('admin.colJoined') }}</dt>
              <dd class="users__num">{{ dateOf(u.createdAt) }}</dd>
            </div>
            <div v-if="u.banReason">
              <dt>{{ t('admin.colBanReason') }}</dt>
              <dd>{{ u.banReason }}</dd>
            </div>
          </dl>
          <div class="users__card-actions">
            <UiButton v-if="u.role !== 'admin'" variant="outline" size="small" theme="danger" @click="emit('ban', u)">
              {{ t('admin.ban') }}
            </UiButton>
            <UiButton v-if="banned" variant="outline" size="small" @click="emit('unban', u)">
              {{ t('admin.unban') }}
            </UiButton>
            <UiButton variant="outline" size="small" @click="emit('resetPassword', u)">
              {{ t('admin.resetPwd') }}
            </UiButton>
            <UiButton variant="outline" size="small" @click="emit('toggleRole', u)">
              {{ roleAction(u) }}
            </UiButton>
          </div>
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.users {
  border: 1px solid var(--mc-hairline);
  border-radius: var(--mc-radius-md);
  overflow: hidden;
  background: var(--td-bg-color-container);
}

/* ===== States ===== */
.users__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--mc-sp-3);
  padding: var(--mc-sp-10) var(--mc-sp-4);
}

.users__state--error p {
  margin: 0;
  color: var(--td-error-color);
  font-size: var(--mc-fs-body);
}

.users__empty-title {
  margin: 0;
  font-size: var(--mc-fs-body);
  font-weight: 500;
}

.users__empty-hint {
  margin: 0;
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
}

.users__skeleton {
  width: 100%;
  height: 40px;
  border-radius: var(--mc-radius-sm);
  background: var(--td-bg-color-secondarycontainer);
  animation: users-pulse var(--mc-dur-pulse) var(--mc-ease-in-out) infinite;
}

@keyframes users-pulse {
  50% {
    opacity: 0.55;
  }
}

/* ===== Table (>= 768px) ===== */
.users__table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--mc-fs-sm);
}

.users__table th {
  text-align: left;
  padding: var(--mc-sp-2) var(--mc-sp-3);
  background: var(--td-bg-color-secondarycontainer);
  color: var(--td-text-color-secondary);
  font-weight: 500;
  white-space: nowrap;
}

.users__table td {
  padding: var(--mc-sp-3);
  border-top: 1px solid var(--mc-hairline);
  vertical-align: middle;
}

.users__table tbody tr:hover td {
  background: var(--td-bg-color-container-hover);
}

.users__col-actions {
  text-align: right;
}

.users__num {
  font-variant-numeric: tabular-nums;
}

.users__muted {
  color: var(--td-text-color-secondary);
}

.users__na {
  color: var(--td-text-color-secondary);
}

.users__reason {
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.users__user {
  display: flex;
  align-items: center;
  gap: var(--mc-sp-2);
}

.users__avatar {
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--mc-radius-md);
  background: var(--mc-brand-soft);
  color: var(--td-brand-color);
  font-size: var(--mc-fs-sm);
  font-weight: 600;
}

.users__user-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.users__user-meta b {
  font-size: var(--mc-fs-body);
  font-weight: 500;
  overflow-wrap: anywhere;
}

.users__user-meta small {
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
}

.users__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--mc-sp-1);
  white-space: nowrap;
}

/* ===== Cards (< 768px) ===== */
.users__cards {
  display: none;
  list-style: none;
  margin: 0;
  padding: 0;
}

.users__card {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-3);
  padding: var(--mc-sp-4);
  border-top: 1px solid var(--mc-hairline);
}

.users__card:first-child {
  border-top: none;
}

.users__card-head {
  display: flex;
  align-items: center;
  gap: var(--mc-sp-2);
}

.users__card-head .users__user-meta {
  flex: 1;
}

.users__card-facts {
  display: grid;
  gap: var(--mc-sp-1);
  margin: 0;
  font-size: var(--mc-fs-sm);
}

.users__card-facts > div {
  display: flex;
  gap: var(--mc-sp-2);
}

.users__card-facts dt {
  width: 4.5em;
  flex-shrink: 0;
  color: var(--td-text-color-secondary);
}

.users__card-facts dd {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--mc-sp-1);
  min-width: 0;
  overflow-wrap: anywhere;
}

.users__card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--mc-sp-2);
}

.users__card-actions > * {
  flex: 1 1 auto;
}

@media (max-width: 767px) {
  .users__table-wrap {
    display: none;
  }

  .users__cards {
    display: block;
  }
}

@media (prefers-reduced-motion: reduce) {
  .users__skeleton {
    animation: none;
  }
}
</style>