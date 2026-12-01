<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'

import { settingsApi } from '@/api'
import UiButton from '@/components/ui/UiButton.vue'
import UiInput from '@/components/ui/UiInput.vue'
import UiPasswordInput from '@/components/ui/UiPasswordInput.vue'
import { useAsyncAction, useFieldErrors } from '@/composables/useAsyncAction'
import { useFieldFocus } from '@/composables/useFieldFocus'
import { validatePassword, validateUsername } from '@/composables/validation'
import AuthLayout from '@/layout/AuthLayout.vue'
import { safeRedirect } from '@/router/guards'
import { useAuthStore } from '@/stores/auth'

/**
 * 登录页（基准 AuthView.vue 登录部分的同源重写）：
 * - 外壳交给 AuthLayout（品牌行 / 标题 / 卡片 / 链接行层级由外壳统一）
 * - 校验在 composables/validation.ts（纯函数、有单测），错误紧贴字段并持久
 * - 提交失败用 role=alert 内联横幅（不靠 toast），成功后按 ?redirect= 回跳（只接受站内路径）
 * - 站点关闭注册时不出注册入口（公开 /settings 读取失败按「不显示」处理，避免点进去才被拒）
 */
const { t } = useI18n()
const router = useRouter()
const route = useRoute()
const auth = useAuthStore()

const form = reactive({ username: '', password: '' })
const fields = useFieldErrors<'username' | 'password'>(['username', 'password'])
const submit = useAsyncAction()
/** 登录前把焦点带到第一个出错的字段 */
const { setRef, focusField } = useFieldFocus<'username' | 'password'>()

const allowRegister = ref(false)
void settingsApi
  .get()
  .then((s) => {
    allowRegister.value = s.allowRegister
  })
  .catch(() => {
    allowRegister.value = false
  })

function onSubmit(e?: Event) {
  e?.preventDefault()
  if (submit.pending.value) return
  fields.set('username', validateUsername(form.username))
  fields.set('password', validatePassword(form.password))
  if (fields.hasAny()) {
    focusField(fields.errors.value.username ? 'username' : 'password')
    return
  }
  void submit.run(() => auth.login(form.username.trim(), form.password)).then((ok) => {
    if (ok) return router.push(safeRedirect(route.query.redirect))
    return undefined
  })
}
</script>

<template>
  <AuthLayout :title="t('auth.loginTitle')" :subtitle="t('auth.loginSubtitle')">
    <form class="auth-form" novalidate @submit="onSubmit">
      <div class="auth-field">
        <label class="field-label" for="login-username">{{ t('auth.username') }}</label>
        <UiInput
          id="login-username"
          :ref="setRef('username')"
          v-model="form.username"
          size="large"
          :placeholder="t('auth.username')"
          :invalid="Boolean(fields.errors.value.username)"
          clearable
          @update:model-value="fields.clear('username')"
          @enter="onSubmit()"
        >
          <template #prefix-icon>
            <i class="i-lucide-user" aria-hidden="true" />
          </template>
        </UiInput>
        <p v-if="fields.errors.value.username" class="auth-field__error" role="alert">
          {{ fields.message('username') }}
        </p>
      </div>

      <div class="auth-field">
        <label class="field-label" for="login-password">{{ t('auth.password') }}</label>
        <UiPasswordInput
          id="login-password"
          :ref="setRef('password')"
          v-model="form.password"
          :invalid="Boolean(fields.errors.value.password)"
          :placeholder="t('auth.password')"
          aria-label="password"
          @update:model-value="fields.clear('password')"
          @enter="onSubmit()"
        />
        <p v-if="fields.errors.value.password" class="auth-field__error" role="alert">
          {{ fields.message('password') }}
        </p>
      </div>

      <!-- 提交失败的持久内联提示：紧贴提交按钮，toast 消失后仍在 -->
      <p v-if="submit.error.value" class="auth-alert" role="alert">{{ submit.error.value }}</p>

      <UiButton theme="primary" type="submit" block size="large" :loading="submit.pending.value">
        {{ t('auth.login') }}
      </UiButton>
    </form>

    <div class="auth-links">
      <router-link v-if="allowRegister" to="/register">{{ t('auth.toRegister') }}</router-link>
      <span v-else>{{ t('auth.noAccount') }}</span>
    </div>
    <p class="auth-links__aux">
      <router-link to="/forgot">{{ t('auth.forgotLink') }}</router-link>
    </p>
  </AuthLayout>
</template>