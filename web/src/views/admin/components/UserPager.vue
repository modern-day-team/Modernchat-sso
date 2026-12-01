<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import UiButton from '@/components/ui/UiButton.vue'

/** 分页条：上一页/下一页 + 当前位置（数字用 tabular-nums） */
defineProps<{
  page: number
  totalPages: number
  canPrev: boolean
  canNext: boolean
}>()

const emit = defineEmits<{ prev: []; next: [] }>()

const { t } = useI18n()
</script>

<template>
  <nav class="pager mc-row mc-row--between" :aria-label="t('admin.pageInfo', { page, total: totalPages })">
    <span class="pager__info">{{ t('admin.pageInfo', { page, total: totalPages }) }}</span>
    <div class="pager__buttons">
      <UiButton variant="outline" size="small" :disabled="!canPrev" @click="emit('prev')">
        {{ t('admin.prev') }}
      </UiButton>
      <UiButton variant="outline" size="small" :disabled="!canNext" @click="emit('next')">
        {{ t('admin.next') }}
      </UiButton>
    </div>
  </nav>
</template>

<style scoped>
.pager {
  margin-top: var(--mc-sp-4);
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
}

.pager__info {
  font-variant-numeric: tabular-nums;
}

.pager__buttons {
  display: flex;
  gap: var(--mc-sp-2);
}
</style>