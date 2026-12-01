<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import UiButton from '@/components/ui/UiButton.vue'
import UiInput from '@/components/ui/UiInput.vue'
import UiSelect from '@/components/ui/UiSelect.vue'
import type { RoleFilter, StatusFilter } from './userFilters'

/**
 * 搜索 + 筛选工具条。
 * 角色/状态筛选用 UI 套件的 UiSelect（原实现是原生 <select>，绕过了 UI 套件）；
 * 关键词在 Enter 或「搜索」按钮时提交，筛选值变化立即提交（与常见后台习惯一致）。
 */
defineProps<{
  kw: string
  role: RoleFilter
  status: StatusFilter
  loading: boolean
}>()

const emit = defineEmits<{
  'update:kw': [value: string]
  'update:role': [value: RoleFilter]
  'update:status': [value: StatusFilter]
  search: []
  refresh: []
  reset: []
}>()

const { t } = useI18n()

const roleOptions = () => [
  { label: t('admin.allRoles'), value: '' },
  { label: t('admin.roleUser'), value: 'user' },
  { label: t('admin.roleAdmin'), value: 'admin' },
]

const statusOptions = () => [
  { label: t('admin.allStatus'), value: '' },
  { label: t('admin.statusActive'), value: 'active' },
  { label: t('admin.statusBanned'), value: 'banned' },
]

function onRole(v: string | number) {
  emit('update:role', v as RoleFilter)
  emit('search')
}

function onStatus(v: string | number) {
  emit('update:status', v as StatusFilter)
  emit('search')
}

</script>

<template>
  <div class="toolbar mc-row mc-row--wide">
    <div class="toolbar__search">
      <label class="sr-only" for="admin-search">{{ t('admin.searchPlaceholder') }}</label>
      <UiInput
        id="admin-search"
        :model-value="kw"
        :placeholder="t('admin.searchPlaceholder')"
        clearable
        @update:model-value="(v: string) => emit('update:kw', v)"
        @enter="emit('search')"
      >
        <template #prefix-icon><i class="i-lucide-search" aria-hidden="true" /></template>
      </UiInput>
    </div>

    <div class="toolbar__select" data-test="filter-role">
      <UiSelect :model-value="role" :options="roleOptions()" @change="onRole" />
    </div>
    <div class="toolbar__select" data-test="filter-status">
      <UiSelect :model-value="status" :options="statusOptions()" @change="onStatus" />
    </div>

    <UiButton theme="primary" @click="emit('search')">{{ t('admin.search') }}</UiButton>
    <UiButton variant="outline" :loading="loading" @click="emit('refresh')">{{ t('admin.refresh') }}</UiButton>
    <UiButton variant="text" @click="emit('reset')">{{ t('admin.resetFilters') }}</UiButton>
  </div>
</template>

<style scoped>
.toolbar__search {
  flex: 1 1 220px;
  max-width: 360px;
  min-width: 0;
}

.toolbar__select {
  width: 140px;
  flex-shrink: 0;
}

@media (max-width: 767px) {
  .toolbar__search {
    max-width: none;
    flex-basis: 100%;
  }

  .toolbar__select {
    flex: 1 1 120px;
    width: auto;
  }
}
</style>