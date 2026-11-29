<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AuthSplit from '@/components/auth/AuthSplit.vue'
import { Form as TForm, FormItem as TFormItem, MessagePlugin } from 'tdesign-vue-next'
import type { FormProps } from 'tdesign-vue-next'

import { authApi } from '@/api'
import { ApiError } from '@/api/client'
import UiButton from '@/components/ui/UiButton.vue'
import UiInput from '@/components/ui/UiInput.vue'

const { t } = useI18n()

const form = reactive({ email: '' })
const loading = ref(false)
const sent = ref(false)

const rules: FormProps['rules'] = {
  email: [
    { required: true, message: t('auth.required') },
    { email: true, message: t('auth.emailInvalid') },
  ],
}

function onSubmit({ validateResult }: { validateResult: boolean | Record<string, unknown> }) {
  if (validateResult !== true || loading.value) return
  loading.value = true
  authApi
    .forgot(form.email)
    // 恒成功（后端不暴露邮箱存在性）：无论邮箱是否存在都提示已发送
    .then(() => {
      sent.value = true
    })
    .catch((e: unknown) => {
      MessagePlugin.error(e instanceof ApiError ? e.message : t('auth.failed'))
    })
    .finally(() => {
      loading.value = false
    })
}
</script>

<template>
  <AuthSplit app-name="Modernchat SSO" mark-text="S" :subtitle="t('app.subtitle')" :facts="[t('auth.fact1'), t('auth.fact2'), t('auth.fact3')]">
  <main class="auth-card">
    <h1 class="auth-card__title">{{ t('forgot.title') }}</h1>
    <template v-if="!sent">
      <p class="auth-card__hint">{{ t('forgot.hint') }}</p>
      <TForm :data="form" :rules="rules" label-width="0" @submit="onSubmit">
        <TFormItem name="email">
          <label class="field-label" for="f-email">{{ t('auth.email') }}</label>
          <UiInput id="f-email" size="large" v-model="form.email" type="email" :placeholder="t('auth.email')" :aria-label="t('auth.email')" clearable />
        </TFormItem>
        <UiButton theme="primary" type="submit" block size="large" :loading="loading" class="auth-card__submit">
          {{ t('forgot.submit') }}
        </UiButton>
      </TForm>
    </template>
    <template v-else>
      <p class="auth-card__hint">{{ t('forgot.sent') }}</p>
    </template>
    <p class="auth-card__footer">
      <router-link to="/login">{{ t('auth.toLogin') }}</router-link>
    </p>
  </main>
  </AuthSplit>
</template>

<style scoped>

/* 表单列的表面由 AuthSplit 分屏容器提供，卡片本身只负责内容宽度 */
/* 表单项间距放宽（与其他认证页一致） */
:deep(.t-form__item) {
  margin-bottom: var(--mc-sp-5);
}

:deep(.t-input__extra) {
  margin-top: var(--mc-sp-2);
}

.auth-card__submit {
  margin-top: var(--mc-sp-6);
}

.auth-card {
  width: 100%;
  max-width: 380px;
  margin-inline: auto;
}

.auth-card__title {
  font-size: var(--mc-fs-heading);
  font-weight: 600;
  line-height: var(--mc-lh-tight);
  text-align: center;
  margin: 0 0 var(--mc-sp-4);
}

.auth-card__hint {
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
  line-height: var(--mc-lh-normal);
  margin: 0 0 var(--mc-sp-4);
}

.auth-card__footer {
  text-align: center;
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
  margin-top: var(--mc-sp-4);
}
</style>
