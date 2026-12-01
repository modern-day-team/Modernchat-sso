<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { adminApi } from '@/api'
import { DialogPlugin, MessagePlugin } from '@/components/ui/feedback'
import { useDialogConfirm } from '@/composables/useDialogConfirm'
import { useAppI18n } from '@/i18n'
import type { User } from '@/types'
import BanDialog from './components/BanDialog.vue'
import UserPager from './components/UserPager.vue'
import UserStats from './components/UserStats.vue'
import UserTable from './components/UserTable.vue'
import UserToolbar from './components/UserToolbar.vue'
import {
  PAGE_SIZE,
  hasNext,
  normalizeKeyword,
  pageStats,
  totalPages,
  type RoleFilter,
  type StatusFilter,
} from './components/userFilters'
// 封禁操作在 BanDialog 里「先收集天数/原因再统一确认」：
// 弹窗本身是二次确认的载体，确认后只执行一次 adminApi.ban（见 onBan）

/**
 * 账号管理（/admin）：列表 + 搜索筛选 + 统计 + 分页 + 四类危险操作。
 *
 * 危险操作统一走 composables/useDialogConfirm（封禁在 BanDialog 里确认）：
 * - 封禁 / 解封 / 重置密码 / 改角色 都必须二次确认，成功后 toast + 刷新列表；
 * - 重置密码成功后用 DialogPlugin.alert 展示新密码（凭据用等宽字体），只展示一次；
 * - 失败时不关确认框（useDialogConfirm 的约定），并把错误内联在列表上方。
 *
 * 约定：任何 adminApi 写操作之前都必须先拿到确认结果，不允许直接调用。
 */
const { t } = useI18n()
const { te } = useAppI18n()
const { confirmed } = useDialogConfirm()

const users = ref<User[]>([])
const total = ref(0)
const page = ref(1)
const kw = ref('')
const role = ref<RoleFilter>('')
const status = ref<StatusFilter>('')
const loading = ref(false)
/** 列表加载失败：页面级错误态 + 重试（toast 消失后仍有提示） */
const loadError = ref('')
/** 写操作失败的持久提示（内联在列表上方） */
const actionError = ref('')

const stats = computed(() => pageStats(users.value))
const pages = computed(() => totalPages(total.value, PAGE_SIZE))

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const r = await adminApi.listUsers({
      page: page.value,
      pageSize: PAGE_SIZE,
      kw: normalizeKeyword(kw.value),
      role: role.value || undefined,
      status: status.value || undefined,
    })
    users.value = r.users
    total.value = r.total
  } catch (e) {
    loadError.value = te(e)
  } finally {
    loading.value = false
  }
}

function search() {
  page.value = 1
  void load()
}

function reset() {
  kw.value = ''
  role.value = ''
  status.value = ''
  page.value = 1
  void load()
}

function prev() {
  if (page.value <= 1) return
  page.value -= 1
  void load()
}

function next() {
  if (!canNext.value) return
  page.value += 1
  void load()
}

const canPrev = computed(() => page.value > 1)
const canNext = computed(() => hasNext(page.value, total.value, PAGE_SIZE))

// ===== 封禁（BanDialog 负责收集天数与原因） =====
const banOpen = ref(false)
const banTarget = ref<User | null>(null)
const banSaving = ref(false)
const banError = ref('')

function openBan(u: User) {
  actionError.value = ''
  banError.value = ''
  banTarget.value = u
  banOpen.value = true
}

async function onBan({ days, reason }: { days: number; reason: string }) {
  const u = banTarget.value
  if (!u || banSaving.value) return
  banSaving.value = true
  banError.value = ''
  try {
    await adminApi.ban(u.id, days, reason)
    banOpen.value = false
    MessagePlugin.success(t('admin.opDone'))
    await load()
  } catch (e) {
    // 失败保留弹窗与已填内容，错误内联在弹窗里
    banError.value = te(e)
  } finally {
    banSaving.value = false
  }
}

// ===== 解封 =====
async function onUnban(u: User) {
  actionError.value = ''
  let failed = ''
  const ok = await confirmed({
    header: t('admin.confirmUnbanTitle', { name: u.nickname }),
    body: t('admin.confirmUnbanBody'),
    onConfirm: async () => {
      try {
        await adminApi.unban(u.id)
      } catch (e) {
        failed = te(e)
        throw e
      }
    },
  })
  if (!ok) {
    if (failed) actionError.value = failed
    return
  }
  MessagePlugin.success(t('admin.opDone'))
  await load()
}

// ===== 重置密码：新密码属于凭据，用 DialogPlugin.alert 展示（--mc-font-mono 由弹窗 body 承载） =====
async function onResetPassword(u: User) {
  actionError.value = ''
  let newPassword = ''
  let failed = ''
  const ok = await confirmed({
    header: t('admin.confirmResetTitle', { name: u.nickname }),
    body: t('admin.confirmResetBody'),
    danger: true,
    confirmText: t('admin.resetPwd'),
    onConfirm: async () => {
      try {
        const r = await adminApi.resetPassword(u.id)
        newPassword = r.newPassword
      } catch (e) {
        failed = te(e)
        throw e
      }
    },
  })
  if (!ok) {
    if (failed) actionError.value = failed
    return
  }
  // 新密码是凭据：只展示这一次，由站长转达（bodyKind 让弹窗用等宽渲染这段凭据）
  DialogPlugin.alert({
    header: t('admin.newPwdTitle'),
    body: newPassword,
    bodyKind: 'credential',
    confirmBtn: { content: t('common.confirm') },
  })
  await load()
}

// ===== 改角色 =====
async function onToggleRole(u: User) {
  actionError.value = ''
  const nextRole = u.role === 'admin' ? 'user' : 'admin'
  let failed = ''
  const ok = await confirmed({
    header: t('admin.confirmRoleTitle', { name: u.nickname }),
    body: t('admin.confirmRoleBody', {
      name: u.nickname,
      role: nextRole === 'admin' ? t('admin.roleAdmin') : t('admin.roleUser'),
    }),
    danger: nextRole === 'user',
    onConfirm: async () => {
      try {
        await adminApi.setRole(u.id, nextRole)
      } catch (e) {
        failed = te(e)
        throw e
      }
    },
  })
  if (!ok) {
    if (failed) actionError.value = failed
    return
  }
  MessagePlugin.success(t('admin.opDone'))
  await load()
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div class="admin-users">
    <header class="mc-page-head">
      <div>
        <h2 class="mc-page-head__title">{{ t('admin.title') }}</h2>
        <p class="mc-page-head__desc">{{ t('admin.subtitle') }}</p>
      </div>
    </header>

    <UserStats :total="total" :admins="stats.admins" :active="stats.active" :banned="stats.banned" />

    <UserToolbar
      v-model:kw="kw"
      v-model:role="role"
      v-model:status="status"
      :loading="loading"
      @search="search"
      @refresh="load"
      @reset="reset"
    />

    <div v-if="actionError" class="admin-users__alert" role="alert">{{ actionError }}</div>

    <UserTable
      :users="users"
      :loading="loading"
      :error="loadError"
      @ban="openBan"
      @unban="onUnban"
      @reset-password="onResetPassword"
      @toggle-role="onToggleRole"
      @retry="load"
    />

    <UserPager
      v-if="!loading && !loadError && users.length > 0"
      :page="page"
      :total-pages="pages"
      :can-prev="canPrev"
      :can-next="canNext"
      @prev="prev"
      @next="next"
    />

    <BanDialog
      v-model:visible="banOpen"
      :target="banTarget"
      :saving="banSaving"
      :error="banError"
      @confirm="onBan"
    />
  </div>
</template>

<style scoped>
.admin-users {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-4);
}

.admin-users__alert {
  padding: var(--mc-sp-2) var(--mc-sp-3);
  border-radius: var(--mc-radius-md);
  background: color-mix(in srgb, var(--td-error-color) 12%, transparent);
  color: var(--td-error-color);
  font-size: var(--mc-fs-sm);
}
</style>