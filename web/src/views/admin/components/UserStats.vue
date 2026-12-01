<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** 账号统计四格（总数来自接口，其余三项是本页口径，与表格同源） */
defineProps<{
  total: number
  admins: number
  active: number
  banned: number
}>()

const { t } = useI18n()
</script>

<template>
  <div class="mc-grid user-stats">
    <div class="mc-stat mc-col-3">
      <span class="mc-stat__value" data-test="total">{{ total }}</span>
      <span class="mc-stat__label">{{ t('admin.totalUsers') }}</span>
    </div>
    <div class="mc-stat mc-col-3">
      <span class="mc-stat__value" data-test="admins">{{ admins }}</span>
      <span class="mc-stat__label">{{ t('admin.pageAdmins') }}</span>
    </div>
    <div class="mc-stat mc-col-3">
      <span class="mc-stat__value" data-test="active">{{ active }}</span>
      <span class="mc-stat__label">{{ t('admin.pageActive') }}</span>
    </div>
    <div class="mc-stat mc-col-3" :class="{ 'mc-stat--danger': banned > 0 }">
      <span class="mc-stat__value">{{ banned }}</span>
      <span class="mc-stat__label">{{ t('admin.pageBanned') }}</span>
    </div>
  </div>
</template>

<style scoped>
.user-stats {
  row-gap: var(--mc-sp-3);
}
</style>