<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import UiButton from '@/components/ui/UiButton.vue'
import UiInput from '@/components/ui/UiInput.vue'
import UiPasswordInput from '@/components/ui/UiPasswordInput.vue'
import type { PasswordField } from '@/composables/usePasswordForm'

/**
 * 重置密码的表单段（Forgot 第 2 步与独立路由 /reset 共用同一份实现）。
 *
 * - 令牌：邮件链接里的 ?token= 自动带入；也可粘贴完整链接（父组件负责解析）
 * - 新密码 / 确认：字段校验来自父组件的 usePasswordForm（与门户改密同一套规则）
 * - 失败：字段错误紧贴字段，接口错误用 role=alert 内联横幅（持久，不靠 toast）
 * - 成功：内联成功态 + 前往登录链接（不静默跳转）
 *
 * 数据流：本组件只渲染、不改父组件的状态——令牌改动走 update:token，
 * 字段输入与清错走 field-input 事件，由 ForgotView 调用 usePasswordForm 的方法。
 * （两段密码框各自持有本地缓冲，父组件 reset 后经 :key 重新挂载，不会残留明文。）
 */
const props = defineProps<{
  token: string
  /** 已翻译的字段错误；空串 = 通过 */
  fieldErrors: Record<PasswordField, string>
  /** 已翻译的提交失败横幅；空串 = 无 */
  submitError: string
  tokenError: string
  hasToken: boolean
  resetting: boolean
  done: boolean
}>()

const emit = defineEmits<{
  'update:token': [value: string]
  /** 令牌被改动：父组件同步清空 tokenError 与提交失败横幅 */
  tokenChange: []
  /** 字段输入：父组件把值写回 usePasswordForm.form 并清掉该字段错误 */
  'field-input': [field: PasswordField, value: string]
  submit: [e?: Event]
}>()

const { t } = useI18n()

const tokenInvalid = computed(() => Boolean(props.tokenError) || (!props.hasToken && props.submitError !== ''))
const newPassword = defineModel<string>('newPassword', { default: '' })
const confirm = defineModel<string>('confirm', { default: '' })

function onField(field: PasswordField, value: string) {
  emit('field-input', field, value)
}
</script>

<template>
  <template v-if="done">
    <p class="auth-notice auth-notice--success" role="status">{{ t('reset.done') }}</p>
    <p class="reset-step__hint">{{ t('reset.doneHint') }}</p>
    <router-link :to="{ name: 'login' }" class="auth-links reset-step__login">{{ t('reset.goLogin') }}</router-link>
  </template>

  <form v-else class="auth-form" novalidate @submit="emit('submit', $event)">
    <div class="auth-field">
      <label class="field-label" for="reset-token">{{ t('forgot.tokenLabel') }}</label>
      <UiInput
        id="reset-token"
        :model-value="token"
        size="large"
        :placeholder="t('forgot.tokenPlaceholder')"
        :invalid="tokenInvalid"
        clearable
        @update:model-value="
          (v: string) => {
            emit('update:token', v)
            emit('tokenChange')
          }
        "
      />
      <p v-if="tokenError" class="auth-field__error" role="alert">{{ tokenError }}</p>
      <p v-else-if="!hasToken" class="reset-step__hint">{{ t('reset.pasteHint') }}</p>
    </div>

    <div class="auth-field">
      <label class="field-label" for="reset-password">{{ t('reset.newPassword') }}</label>
      <UiPasswordInput
        id="reset-password"
        v-model="newPassword"
        :placeholder="t('reset.newPassword')"
        :invalid="Boolean(fieldErrors.newPassword)"
        aria-label="new-password"
        @update:model-value="(v: string) => onField('newPassword', v)"
        @enter="emit('submit')"
      />
      <p v-if="fieldErrors.newPassword" class="auth-field__error" role="alert">{{ fieldErrors.newPassword }}</p>
    </div>

    <div class="auth-field">
      <label class="field-label" for="reset-confirm">{{ t('reset.confirmNew') }}</label>
      <UiPasswordInput
        id="reset-confirm"
        v-model="confirm"
        :placeholder="t('reset.confirmNew')"
        :invalid="Boolean(fieldErrors.confirm)"
        aria-label="confirm-password"
        @update:model-value="(v: string) => onField('confirm', v)"
        @enter="emit('submit')"
      />
      <p v-if="fieldErrors.confirm" class="auth-field__error" role="alert">{{ fieldErrors.confirm }}</p>
    </div>

    <p v-if="submitError" class="auth-alert" role="alert">{{ submitError }}</p>

    <UiButton theme="primary" type="submit" block size="large" :loading="resetting">
      {{ t('reset.submit') }}
    </UiButton>
  </form>
</template>

<style scoped>
.reset-step__hint {
  margin: 0;
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
  color: var(--td-text-color-secondary);
}

.reset-step__login {
  border-top: 1px solid var(--mc-hairline);
  padding-top: var(--mc-sp-4);
}
</style>