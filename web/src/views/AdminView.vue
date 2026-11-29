<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { MessagePlugin } from 'tdesign-vue-next'

import { adminApi } from '@/api'
import { ApiError } from '@/api/client'
import UiButton from '@/components/ui/UiButton.vue'
import UiDialog from '@/components/ui/UiDialog.vue'
import UiInput from '@/components/ui/UiInput.vue'
import UiTag from '@/components/ui/UiTag.vue'
import type { User } from '@/types'

const { t } = useI18n()

const users = ref<User[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = 20
const kw = ref('')
const roleFilter = ref<'user' | 'admin' | ''>('')
const statusFilter = ref<'active' | 'banned' | ''>('')
const loading = ref(false)
/* 列表加载失败：页面级错误态 + 重试入口，不能只靠 toast */
const loadError = ref('')

const pageAdmins = computed(() => users.value.filter((u) => u.role === 'admin').length)
const pageActive = computed(() => users.value.filter((u) => !isBanned(u)).length)
const pageBanned = computed(() => users.value.filter(isBanned).length)
const totalPages = computed(() => Math.ceil(total.value / pageSize) || 1)

/** 拉取用户列表 */
async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const r = await adminApi.listUsers({
      page: page.value,
      pageSize,
      kw: kw.value,
      role: roleFilter.value || undefined,
      status: statusFilter.value || undefined,
    })
    users.value = r.users
    total.value = r.total
  } catch (e: unknown) {
    loadError.value = e instanceof ApiError ? e.message : t('auth.failed')
    MessagePlugin.error(loadError.value)
  } finally {
    loading.value = false
  }
}

function search() {
  page.value = 1
  void load()
}

function resetFilters() {
  kw.value = ''
  roleFilter.value = ''
  statusFilter.value = ''
  page.value = 1
  void load()
}

function isBanned(u: User): boolean {
  return !!u.bannedUntil && new Date(u.bannedUntil).getTime() > Date.now()
}

// 封禁对话框：天数（0=永久）与原因一次填完，替换浏览器原生 prompt
const banVisible = ref(false)
const banTarget = ref<User | null>(null)
const banDaysText = ref('0')
const banReason = ref('')
const banSaving = ref(false)

function onBan(u: User) {
  banTarget.value = u
  banDaysText.value = '0'
  banReason.value = ''
  banVisible.value = true
}

function onBanConfirm() {
  const u = banTarget.value
  if (!u || banSaving.value) return
  const days = Number(banDaysText.value.trim())
  if (!Number.isInteger(days) || days < 0 || days > 3650) {
    MessagePlugin.warning(t('admin.banInvalid'))
    return
  }
  banSaving.value = true
  adminApi
    .ban(u.id, days, banReason.value.trim())
    .then(() => {
      banVisible.value = false
      MessagePlugin.success(t('admin.opDone'))
      void load()
    })
    .catch((e: unknown) => {
      MessagePlugin.error(e instanceof ApiError ? e.message : t('auth.failed'))
    })
    .finally(() => {
      banSaving.value = false
    })
}

function onUnban(u: User) {
  adminApi
    .unban(u.id)
    .then(() => {
      MessagePlugin.success(t('admin.opDone'))
      void load()
    })
    .catch((e: unknown) => {
      MessagePlugin.error(e instanceof ApiError ? e.message : t('auth.failed'))
    })
}

function onResetPassword(u: User) {
  adminApi
    .resetPassword(u.id)
    .then((r) => {
      MessagePlugin.success(t('admin.newPwd', { pwd: r.newPassword }))
    })
    .catch((e: unknown) => {
      MessagePlugin.error(e instanceof ApiError ? e.message : t('auth.failed'))
    })
}

function onToggleRole(u: User) {
  const role = u.role === 'admin' ? 'user' : 'admin'
  adminApi
    .setRole(u.id, role)
    .then(() => {
      MessagePlugin.success(t('admin.opDone'))
      void load()
    })
    .catch((e: unknown) => {
      MessagePlugin.error(e instanceof ApiError ? e.message : t('auth.failed'))
    })
}

onMounted(() => {
  void load()
})
</script>

<template>
  <main class="mc-page">
    <header class="mc-page-head">
      <div>
        <h1 class="mc-page-head__title">{{ t('admin.title') }}</h1>
        <p class="mc-page-head__desc">{{ t('admin.subtitle') }}</p>
      </div>

    </header>

    <div class="admin-body mc-panel">
      <div class="admin-stats mc-grid">
        <div class="mc-stat mc-col-3">
          <span class="mc-stat__value">{{ total }}</span>
          <span class="mc-stat__label">{{ t('admin.totalUsers') }}</span>
        </div>
        <div class="mc-stat mc-col-3">
          <span class="mc-stat__value">{{ pageAdmins }}</span>
          <span class="mc-stat__label">{{ t('admin.pageAdmins') }}</span>
        </div>
        <div class="mc-stat mc-col-3">
          <span class="mc-stat__value">{{ pageActive }}</span>
          <span class="mc-stat__label">{{ t('admin.activeUsers') }}</span>
        </div>
        <div class="mc-stat mc-col-3" :class="{ 'mc-stat--danger': pageBanned > 0 }">
          <span class="mc-stat__value">{{ pageBanned }}</span>
          <span class="mc-stat__label">{{ t('admin.pageBanned') }}</span>
        </div>
      </div>

      <div class="admin-toolbar mc-row mc-row--wide">
        <UiInput v-model="kw" :placeholder="t('admin.searchPlaceholder')" :aria-label="t('admin.searchPlaceholder')" clearable @enter="search">
          <template #prefix-icon>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" /><path d="m16 16 4 4" />
            </svg>
          </template>
        </UiInput>
        <select v-model="roleFilter" class="admin-select" :aria-label="t('admin.filterRole')">
          <option value="">{{ t('admin.allRoles') }}</option>
          <option value="user">{{ t('admin.roleUser') }}</option>
          <option value="admin">{{ t('admin.roleAdmin') }}</option>
        </select>
        <select v-model="statusFilter" class="admin-select" :aria-label="t('admin.filterStatus')">
          <option value="">{{ t('admin.allStatus') }}</option>
          <option value="active">{{ t('admin.statusActive') }}</option>
          <option value="banned">{{ t('admin.statusBanned') }}</option>
        </select>
        <UiButton theme="primary" @click="search">{{ t('admin.search') }}</UiButton>
        <UiButton variant="outline" :loading="loading" @click="load">{{ t('admin.refresh') }}</UiButton>
        <UiButton variant="text" @click="resetFilters">{{ t('admin.resetFilters') }}</UiButton>
      </div>

    <div class="admin-table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>{{ t('admin.colUser') }}</th>
            <th>{{ t('admin.colEmail') }}</th>
            <th>{{ t('admin.colEmailVerified') }}</th>
            <th>{{ t('admin.colRole') }}</th>
            <th>{{ t('admin.colStatus') }}</th>
            <th>{{ t('admin.colBanReason') }}</th>
            <th>{{ t('admin.colJoined') }}</th>
            <th class="col-actions">{{ t('admin.colActions') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="u in users" :key="u.id">
            <td class="num">{{ u.id }}</td>
            <td>
              <div class="user-cell">
                <span class="user-cell__avatar">{{ u.nickname?.slice(0, 1) || '?' }}</span>
                <span class="user-cell__meta">
                  <b>{{ u.nickname }}</b>
                  <small>@{{ u.username }}</small>
                </span>
              </div>
            </td>
            <td class="email-cell">{{ u.email || '—' }}</td>
            <td>
              <UiTag v-if="u.emailVerified" theme="success" variant="outline" size="small">{{ t('admin.verified') }}</UiTag>
              <UiTag v-else-if="u.email" theme="default" variant="outline" size="small">{{ t('admin.unverified') }}</UiTag>
              <span v-else class="admin-na">—</span>
            </td>
            <td>
              <UiTag :theme="u.role === 'admin' ? 'primary' : 'default'">{{ u.role }}</UiTag>
            </td>
            <td>
              <UiTag :theme="isBanned(u) ? 'danger' : 'success'">
                {{ isBanned(u) ? t('admin.banned') : t('admin.active') }}
              </UiTag>
            </td>
            <td class="email-cell admin-ban-reason">{{ u.banReason || '—' }}</td>
            <td class="num">{{ new Date(u.createdAt).toLocaleDateString() }}</td>
            <td>
              <div class="row-actions">
                <UiButton v-if="u.role !== 'admin'" variant="text" size="small" theme="danger" @click="onBan(u)">
                  {{ t('admin.ban') }}
                </UiButton>
                <UiButton v-if="isBanned(u)" variant="text" size="small" @click="onUnban(u)">
                  {{ t('admin.unban') }}
                </UiButton>
                <UiButton variant="text" size="small" @click="onResetPassword(u)">
                  {{ t('admin.resetPwd') }}
                </UiButton>
                <UiButton variant="text" size="small" @click="onToggleRole(u)">
                  {{ u.role === 'admin' ? t('admin.setUser') : t('admin.setAdmin') }}
                </UiButton>
              </div>
            </td>
          </tr>
          <!-- 加载失败：表格区给出持久错误态 + 重试（toast 消失后仍有提示） -->
          <tr v-if="loadError && !loading">
            <td colspan="7" class="admin-empty admin-error" role="alert">
              <p>{{ loadError }}</p>
              <UiButton variant="outline" size="small" @click="load">{{ t('admin.retry') }}</UiButton>
            </td>
          </tr>
          <tr v-if="!loading && !loadError && users.length === 0">
            <td colspan="7" class="admin-empty">{{ t('admin.empty') }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="admin-pager mc-row mc-row--between">
      <span class="admin-pager__info">{{ t('admin.pageInfo', { page, total: totalPages }) }}</span>
      <div class="admin-pager__buttons mc-row">
        <UiButton size="small" :disabled="page <= 1" @click="page -= 1; load()">{{ t('admin.prev') }}</UiButton>
        <UiButton size="small" :disabled="page * pageSize >= total" @click="page += 1; load()">{{ t('admin.next') }}</UiButton>
      </div>
    </div>
    </div>

    <UiDialog
      v-model:visible="banVisible"
      :header="t('admin.banTitle', { name: banTarget?.nickname ?? '' })"
      width="420"
      :confirm-btn="{ content: t('admin.ban'), theme: 'danger' }"
      :confirm-btn-loading="banSaving"
      @confirm="onBanConfirm"
    >
      <div class="ban-form">
        <div class="ban-form__warning">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" />
          </svg>
          <span>{{ t('admin.banWarning') }}</span>
        </div>
        <label class="ban-form__label" for="ban-days">{{ t('admin.banPrompt') }}</label>
        <UiInput id="ban-days" v-model="banDaysText" />
        <label class="ban-form__label" for="ban-reason">{{ t('admin.reasonPrompt') }}</label>
        <UiInput id="ban-reason" v-model="banReason" :maxlength="200" />
        <p class="ban-form__hint">{{ t('admin.banInvalid') }}</p>
      </div>
    </UiDialog>
  </main>
</template>

<style scoped>
/* 页面骨架：.mc-page（容器 + 留白 + 区块节奏）+ .mc-page-head + .mc-panel，
   宽度随容器档位走（≤1024 自然收窄），不再写死 1000px */
.admin-body {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-4);
}

/* 搜索框占主宽，但不无限拉长；筛选 select 紧凑跟随 */
.admin-toolbar > :first-child {
  flex: 1;
  max-width: 360px;
}

.admin-select {
  height: 2rem;
  padding: 0 10px;
  border: 1px solid var(--mc-hairline);
  border-radius: var(--mc-radius-sm);
  background: var(--td-bg-color-container);
  color: var(--td-text-color-primary);
  font-size: var(--mc-fs-sm);
  cursor: pointer;
}

.admin-select:focus-visible {
  outline: 2px solid var(--td-brand-color);
  outline-offset: 2px;
}

.admin-table-wrap {
  border: 1px solid var(--mc-hairline);
  border-radius: var(--mc-radius-md);
  overflow: hidden;
}

.admin-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--mc-fs-sm);
}

.admin-table th {
  text-align: left;
  padding: var(--mc-sp-2) var(--mc-sp-3);
  background: var(--td-bg-color-secondarycontainer);
  color: var(--td-text-color-secondary);
  font-weight: 500;
  white-space: nowrap;
}

.admin-table td {
  padding: var(--mc-sp-3);
  border-top: 1px solid var(--mc-hairline);
  vertical-align: middle;
}

.admin-table tbody tr:hover td {
  background: var(--td-bg-color-container-hover);
}

.col-actions { text-align: right; }
.num { font-variant-numeric: tabular-nums; }
.email-cell { color: var(--td-text-color-secondary); }

.admin-na {
  color: var(--td-text-color-placeholder);
}

.admin-ban-reason {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-cell {
  display: flex;
  align-items: center;
  gap: var(--mc-sp-2);
}

.user-cell__avatar {
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--mc-radius-md);
  background: var(--mc-brand-soft);
  color: var(--td-brand-color);
  font-size: var(--mc-fs-sm);
  font-weight: 600;
}

.user-cell__meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.user-cell__meta b {
  font-size: var(--mc-fs-body);
  font-weight: 500;
  color: var(--td-text-color-primary);
}

.user-cell__meta small {
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-placeholder);
}

.row-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
}

.admin-empty {
  text-align: center;
  padding: var(--mc-sp-10) var(--mc-sp-3) !important;
  color: var(--td-text-color-placeholder);
}

/* 加载失败的错误态：红色文案 + 重试按钮 */
.admin-error p {
  margin: 0 0 var(--mc-sp-2);
  color: var(--td-error-color);
}

.admin-pager {
  margin-top: var(--mc-sp-4);
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
}

.ban-form {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-1);
  padding: var(--mc-sp-1) 0 var(--mc-sp-2);
}

.ban-form__warning {
  display: flex;
  align-items: center;
  gap: var(--mc-sp-2);
  padding: var(--mc-sp-2) var(--mc-sp-3);
  margin-bottom: var(--mc-sp-1);
  border-radius: var(--mc-radius-md);
  background: var(--mc-warning-soft);
  color: var(--td-warning-color);
  font-size: var(--mc-fs-sm);
}

.ban-form__label {
  font-size: var(--mc-fs-body);
  color: var(--td-text-color-primary);
}

.ban-form__hint {
  margin: 0;
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
}

/* 标准断点（原 720 归并到 768）：窄屏表格横向滚动 */
@media (max-width: 767px) {
  .admin-table-wrap { overflow-x: auto; }
  .admin-table { min-width: 760px; }
}
</style>
