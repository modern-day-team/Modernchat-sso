<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import UiDialog from '@/components/ui/UiDialog.vue'
import UiInput from '@/components/ui/UiInput.vue'
import type { User } from '@/types'

/**
 * 封禁对话框：天数（0 = 永久，上限 3650）与原因一次填完。
 * - 天数校验不通过时内联报错（role=alert），不再用 toast 提示；
 * - 确认按钮的 loading 由父组件传入，请求失败时不关闭弹窗（父组件把错误回填到 error）。
 */
const props = defineProps<{
  visible: boolean
  target: User | null
  saving: boolean
  error: string
}>()

const emit = defineEmits<{
  'update:visible': [value: boolean]
  confirm: [{ days: number; reason: string }]
}>()

const { t } = useI18n()

const daysText = ref('0')
const reason = ref('')
const daysError = ref('')
const daysEl = ref<InstanceType<typeof UiInput> | null>(null)

// 每次打开重置表单，避免沿用上一个用户的天数/原因
watch(
  () => props.visible,
  (v) => {
    if (!v) return
    daysText.value = '0'
    reason.value = ''
    daysError.value = ''
    void nextTick(() => daysEl.value?.focus())
  },
)

function confirm() {
  daysError.value = ''
  const raw = daysText.value.trim()
  const days = Number(raw)
  if (raw === '' || !Number.isInteger(days) || days < 0 || days > 3650) {
    daysError.value = t('admin.banInvalid')
    void nextTick(() => daysEl.value?.focus())
    return
  }
  emit('confirm', { days, reason: reason.value.trim() })
}
</script>

<template>
  <UiDialog
    :visible="visible"
    :header="t('admin.banTitle', { name: target?.nickname ?? '' })"
    :width="420"
    :confirm-btn="{ content: t('admin.ban'), theme: 'danger' }"
    :confirm-btn-loading="saving"
    @update:visible="(v: boolean) => emit('update:visible', v)"
    @confirm="confirm"
  >
    <div class="ban-form">
      <p class="ban-form__warning">
        <i class="i-lucide-triangle-alert" aria-hidden="true" />
        <span>{{ t('admin.banWarning') }}</span>
      </p>

      <div class="auth-field">
        <label class="field-label" for="ban-days">{{ t('admin.banPrompt') }}</label>
        <UiInput
          id="ban-days"
          ref="daysEl"
          v-model="daysText"
          :invalid="Boolean(daysError)"
          @update:model-value="daysError = ''"
        />
        <p v-if="daysError" class="auth-field__error" role="alert">{{ daysError }}</p>
      </div>

      <div class="auth-field">
        <label class="field-label" for="ban-reason">{{ t('admin.reasonPrompt') }}</label>
        <UiInput id="ban-reason" v-model="reason" :maxlength="200" />
      </div>

      <p v-if="error" class="auth-alert" role="alert">{{ error }}</p>
    </div>
  </UiDialog>
</template>

<style scoped>
.ban-form {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-3);
  padding: var(--mc-sp-1) 0 var(--mc-sp-2);
}

.ban-form__warning {
  display: flex;
  align-items: center;
  gap: var(--mc-sp-2);
  margin: 0;
  padding: var(--mc-sp-2) var(--mc-sp-3);
  border-radius: var(--mc-radius-md);
  background: var(--mc-warning-soft);
  color: var(--td-warning-color);
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
}
</style>