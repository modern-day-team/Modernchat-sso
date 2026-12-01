<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'

import { authApi } from '@/api'
import UiButton from '@/components/ui/UiButton.vue'
import UiInput from '@/components/ui/UiInput.vue'
import { useFieldErrors } from '@/composables/useAsyncAction'
import { usePasswordForm } from '@/composables/usePasswordForm'
import { validateEmail } from '@/composables/validation'
import AuthLayout from '@/layout/AuthLayout.vue'
import ResetPasswordStep from './auth/ResetPasswordStep.vue'

/**
 * 忘记密码 / 重置密码（对齐基准 ForgotView.vue 的两步流程）：
 *
 * - 第 1 步（/forgot）：填邮箱发送重置邮件；后端恒 200（不暴露邮箱存在性），
 *   成功后内联显示「已发送」并允许换邮箱重发，不再只靠 toast。
 * - 第 2 步（/reset?token=…）：粘贴令牌 + 新密码；独立路由 /reset 渲染同一段代码
 *   （views/auth/ResetPasswordStep.vue），不复制表单。
 * - 成功后内联显示「已重置 + 前往登录」链接（替代原 setTimeout 1.5s 静默跳转）。
 * - 提交失败用 role=alert 内联横幅；字段校验错误紧贴字段。
 *
 * 页面同时从路由取名（forgot / reset）决定初始步骤，因此两个路由可以指向同一组件，
 * 也可以像现在这样各一个薄壳页面。
 */
const props = defineProps<{ initialStep?: 'email' | 'token'; initialToken?: string }>()

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

type Step = 'email' | 'token'
const step = ref<Step>(props.initialStep ?? (typeof route.query.token === 'string' ? 'token' : 'email'))

/** 路由切换（/forgot ↔ /reset）时跟随：?token= 到达即进第 2 步 */
watch(
  () => route.query.token,
  (tok) => {
    if (typeof tok === 'string' && tok) {
      step.value = 'token'
      token.value = tok
    }
  },
)

// ===== 第 1 步：发送重置邮件 =====
const emailForm = reactive({ email: '' })
const emailFields = useFieldErrors<'email'>(['email'])
const emailLoading = ref(false)
const emailSent = ref(false)
const emailError = ref('')

async function sendEmail(e?: Event) {
  e?.preventDefault()
  if (emailLoading.value) return
  emailSent.value = false
  emailError.value = ''
  emailFields.set('email', validateEmail(emailForm.email))
  if (emailFields.hasAny()) return
  emailLoading.value = true
  try {
    await authApi.forgot(emailForm.email.trim())
    emailSent.value = true
  } catch (e2) {
    emailError.value = e2 instanceof Error ? e2.message : t('auth.failed')
  } finally {
    emailLoading.value = false
  }
}

// ===== 第 2 步：令牌 + 新密码 =====
const pwd = usePasswordForm({ withOld: false })
const token = ref(props.initialToken ?? (typeof route.query.token === 'string' ? route.query.token : ''))
const tokenError = ref('')
const resetting = ref(false)
const done = ref(false)

/** 邮件里的完整链接直接粘贴时取出 token 参数，也接受裸令牌 */
function normalizeToken(raw: string): string {
  const v = raw.trim()
  if (v && /^https?:\/\//i.test(v)) {
    try {
      return new URL(v).searchParams.get('token') ?? ''
    } catch {
      return ''
    }
  }
  return v
}

const hasToken = computed(() => normalizeToken(token.value).length > 0)

/** 字段错误由 usePasswordForm 存 i18n 键，这里翻译成展示文案交给表单段 */
const resetFieldErrors = computed(() => ({
  oldPassword: pwd.errorOf('oldPassword'),
  newPassword: pwd.errorOf('newPassword'),
  confirm: pwd.errorOf('confirm'),
}))

/** 字段输入：写回 usePasswordForm（同时清掉该字段错误与提交失败横幅） */
function onResetFieldInput(field: 'oldPassword' | 'newPassword' | 'confirm', value: string) {
  pwd.form[field] = value
  pwd.onInput(field)
}

/**
 * 重置成功后 pwd.reset() 清空表单；表单段里的密码框各自持有本地缓冲，
 * 换 key 重新挂载才能保证旧密码不出现在界面上。
 */
const resetStepKey = ref(0)

async function submitReset(e?: Event) {
  e?.preventDefault()
  if (resetting.value) return
  tokenError.value = ''
  done.value = false
  const tok = normalizeToken(token.value)
  if (!tok) {
    tokenError.value = t('forgot.tokenInvalid')
    return
  }
  if (!pwd.validate()) return
  resetting.value = true
  try {
    await authApi.reset(tok, pwd.form.newPassword)
    done.value = true
    pwd.reset()
    token.value = ''
    resetStepKey.value += 1
  } catch (err) {
    pwd.submitError.value = err instanceof Error ? err.message : t('auth.failed')
  } finally {
    resetting.value = false
  }
}

function backToEmail() {
  step.value = 'email'
  void router.push({ name: 'forgot' })
}
</script>

<template>
  <AuthLayout :title="t('forgot.title')">
    <template v-if="step === 'email'">
      <p class="auth-notice">{{ t('forgot.hint') }}</p>
      <p class="forgot-step" role="status">{{ t('auth.step', { n: 1, total: 2 }) }}</p>

      <p v-if="emailSent" class="auth-notice auth-notice--success" role="status">{{ t('forgot.sent') }}</p>

      <form class="auth-form" novalidate @submit="sendEmail">
        <div class="auth-field">
          <label class="field-label" for="forgot-email">{{ t('auth.email') }}</label>
          <UiInput
            id="forgot-email"
            v-model="emailForm.email"
            size="large"
            type="email"
            :placeholder="t('auth.email')"
            :invalid="Boolean(emailFields.errors.value.email)"
            clearable
            @update:model-value="emailFields.clear('email'); emailSent = false"
            @enter="sendEmail()"
          >
            <template #prefix-icon><i class="i-lucide-mail" aria-hidden="true" /></template>
          </UiInput>
          <p v-if="emailFields.errors.value.email" class="auth-field__error" role="alert">
            {{ emailFields.message('email') }}
          </p>
        </div>

        <p v-if="emailError" class="auth-alert" role="alert">{{ emailError }}</p>

        <UiButton theme="primary" type="submit" block size="large" :loading="emailLoading">
          {{ emailSent ? t('forgot.resend') : t('forgot.submit') }}
        </UiButton>
      </form>
    </template>

    <template v-else>
      <p class="auth-notice">{{ t('forgot.stepToken') }}</p>
      <p class="forgot-step" role="status">{{ t('auth.step', { n: 2, total: 2 }) }}</p>
      <ResetPasswordStep
        :key="resetStepKey"
        v-model:token="token"
        v-model:new-password="pwd.form.newPassword"
        v-model:confirm="pwd.form.confirm"
        :field-errors="resetFieldErrors"
        :submit-error="pwd.submitError.value"
        :token-error="tokenError"
        :resetting="resetting"
        :done="done"
        :has-token="hasToken"
        @token-change="tokenError = ''; pwd.submitError.value = ''"
        @field-input="onResetFieldInput"
        @submit="submitReset"
      />
    </template>

    <div class="auth-links">
      <button v-if="step === 'token'" type="button" class="auth-link-btn" @click="backToEmail">
        {{ t('forgot.backToEmail') }}
      </button>
      <router-link to="/login">{{ t('auth.toLogin') }}</router-link>
    </div>
  </AuthLayout>
</template>

<style scoped>
.forgot-step {
  margin: 0;
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
  text-align: center;
}
</style>