<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'

import { authApi } from '@/api'
import { ApiError } from '@/api/client'
import UiButton from '@/components/ui/UiButton.vue'
import UiPasswordInput from '@/components/ui/UiPasswordInput.vue'
import { MessagePlugin } from '@/components/ui/feedback'
import { useDialogConfirm } from '@/composables/useDialogConfirm'
import { useFieldFocus } from '@/composables/useFieldFocus'
import { usePasswordForm } from '@/composables/usePasswordForm'
import { useAuthStore } from '@/stores/auth'

/**
 * 安全面板：修改密码 + 退出登录。
 *
 * - 改密表单来自 composables/usePasswordForm（与 /reset 共用校验规则）
 * - 成功后服务端吊销全部 token：先登出清态再回登录页（原 HomeView 的行为）
 * - 退出登录是危险操作：走 useDialogConfirm 统一二次确认（吊销全部设备会话）
 */
const { t } = useI18n()
const router = useRouter()
const auth = useAuthStore()
const { confirmed } = useDialogConfirm()
const { setRef, focusField } = useFieldFocus<'oldPassword' | 'newPassword' | 'confirm'>()

const pwd = usePasswordForm({ withOld: true })
const open = ref(false)
const changing = ref(false)
const loggingOut = ref(false)

async function onLogout() {
  if (loggingOut.value) return
  const ok = await confirmed({
    header: t('home.logoutConfirmTitle'),
    body: t('home.logoutConfirmBody'),
    danger: true,
    confirmText: t('home.logout'),
    onConfirm: async () => {
      loggingOut.value = true
      try {
        await auth.logout()
      } finally {
        loggingOut.value = false
      }
    },
  })
  if (!ok) return
  MessagePlugin.success(t('home.loggedOut'))
  await router.push('/login')
}

async function onSubmit(e?: Event) {
  e?.preventDefault()
  if (changing.value) return
  if (!pwd.validate()) {
    const first = pwd.fieldErrors.oldPassword
      ? 'oldPassword'
      : pwd.fieldErrors.newPassword
        ? 'newPassword'
        : 'confirm'
    focusField(first)
    return
  }
  changing.value = true
  try {
    await authApi.changePassword(pwd.form.oldPassword, pwd.form.newPassword)
    MessagePlugin.success(t('home.pwdChanged'))
    // 服务端已 bump token_version：本地会话立即失效
    await auth.logout()
    await router.push('/login')
  } catch (err) {
    pwd.submitError.value = err instanceof ApiError ? err.message : t('auth.failed')
  } finally {
    changing.value = false
  }
}

function toggle() {
  open.value = !open.value
  if (!open.value) pwd.reset()
}
</script>

<template>
  <section class="mc-panel security">
    <h2 class="mc-panel__title">{{ t('home.security') }}</h2>
    <p class="security__hint">{{ t('home.pwdFormHint') }}</p>

    <div class="security__actions">
      <UiButton variant="outline" block :aria-expanded="open" @click="toggle">
        {{ t('home.changePassword') }}
      </UiButton>
      <UiButton theme="danger" variant="outline" block :loading="loggingOut" @click="onLogout">
        {{ t('home.logout') }}
      </UiButton>
    </div>
    <p class="security__hint">{{ t('home.logoutHint') }}</p>

    <form v-if="open" class="security__form" novalidate @submit="onSubmit">
      <div class="auth-field">
        <label class="field-label" for="pwd-old">{{ t('home.oldPassword') }}</label>
        <UiPasswordInput
          id="pwd-old"
          :ref="setRef('oldPassword')"
          v-model="pwd.form.oldPassword"
          :placeholder="t('home.oldPassword')"
          :invalid="Boolean(pwd.fieldErrors.oldPassword)"
          aria-label="old-password"
          @update:model-value="pwd.onInput('oldPassword')"
        />
        <p v-if="pwd.fieldErrors.oldPassword" class="auth-field__error" role="alert">
          {{ pwd.errorOf('oldPassword') }}
        </p>
      </div>

      <div class="auth-field">
        <label class="field-label" for="pwd-new">{{ t('home.newPassword') }}</label>
        <UiPasswordInput
          id="pwd-new"
          :ref="setRef('newPassword')"
          v-model="pwd.form.newPassword"
          :placeholder="t('home.newPassword')"
          :invalid="Boolean(pwd.fieldErrors.newPassword)"
          aria-label="new-password"
          @update:model-value="pwd.onInput('newPassword')"
        />
        <p v-if="pwd.fieldErrors.newPassword" class="auth-field__error" role="alert">
          {{ pwd.errorOf('newPassword') }}
        </p>
      </div>

      <div class="auth-field">
        <label class="field-label" for="pwd-confirm">{{ t('home.confirmNew') }}</label>
        <UiPasswordInput
          id="pwd-confirm"
          :ref="setRef('confirm')"
          v-model="pwd.form.confirm"
          :placeholder="t('home.confirmNew')"
          :invalid="Boolean(pwd.fieldErrors.confirm)"
          aria-label="confirm-password"
          @update:model-value="pwd.onInput('confirm')"
          @enter="onSubmit()"
        />
        <p v-if="pwd.fieldErrors.confirm" class="auth-field__error" role="alert">
          {{ pwd.errorOf('confirm') }}
        </p>
      </div>

      <p v-if="pwd.submitError.value" class="auth-alert" role="alert">{{ pwd.submitError.value }}</p>

      <UiButton theme="primary" type="submit" block size="large" :loading="changing">
        {{ t('home.pwdSubmit') }}
      </UiButton>
    </form>
  </section>
</template>

<style scoped>
.security {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-3);
}

.security__hint {
  margin: 0;
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
  color: var(--td-text-color-secondary);
}

.security__actions {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-2);
}

/* Password form in a nested card: inputs need a visible boundary */
.security__form {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-4);
  margin-top: var(--mc-sp-2);
  padding: var(--mc-sp-4);
  border: 1px solid var(--mc-hairline);
  border-radius: var(--mc-radius-md);
  background: var(--td-bg-color-secondarycontainer);
}
</style>