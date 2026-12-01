<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { authApi, settingsApi } from '@/api'
import { ApiError } from '@/api/client'
import UiButton from '@/components/ui/UiButton.vue'
import UiInput from '@/components/ui/UiInput.vue'
import UiPasswordInput from '@/components/ui/UiPasswordInput.vue'
import { MessagePlugin } from '@/components/ui/feedback'
import { useAsyncAction, useFieldErrors } from '@/composables/useAsyncAction'
import { useEmailCode } from '@/composables/useEmailCode'
import { useFieldFocus } from '@/composables/useFieldFocus'
import {
  validateCode,
  validateConfirm,
  validateEmail,
  validateNickname,
  validatePassword,
  validateUsername,
} from '@/composables/validation'
import { useAuthStore } from '@/stores/auth'

/**
 * 注册表单卡片（供 RegisterView 渲染在上传外观/页面状态测试里直接挂载）。
 *
 * 字段显隐（对齐基准 AuthView.vue:48-50、131-140 的口径）：
 * - 站点公开开关拉取失败时按「不需要邮箱验证」处理——不默认 needEmail=true 让人白填；
 * - 关闭邮箱验证时「邮箱行 + 验证码行」两行都不出现，不留下空框；
 * - 发送验证码按钮只随验证码行出现；冷却由服务端 cooldownSeconds 驱动（useEmailCode，上限 600）。
 *
 * 「首次部署」折叠区（安装令牌 setupToken）保留：后端 server/internal/service/account.go:156-163
 * 要求首个注册账号必须携带它，属部署引导交互。
 *
 * 成功后 emit success：页面负责跳转，表单只负责提交与错误展示。
 */
const emit = defineEmits<{ success: [] }>()

const { t } = useI18n()
const auth = useAuthStore()

const form = reactive({
  username: '',
  nickname: '',
  email: '',
  emailCode: '',
  password: '',
  confirm: '',
  setupToken: '',
})

type Field = 'username' | 'nickname' | 'email' | 'emailCode' | 'password' | 'confirm' | 'setupToken'
const fields = useFieldErrors<Field>(['username', 'email', 'emailCode', 'password', 'confirm', 'nickname'])
const submit = useAsyncAction()
const { setRef, focusField } = useFieldFocus<Field>()

const needCode = ref(false)
const needEmail = computed(() => needCode.value)
const registerClosed = ref(false)
/**
 * 开关拉取失败 ≠ 站点关闭注册。失败时单独提示，不能渲染成「已关闭注册」——
 * 否则后端正常时用户也会看到误导性的关闭文案。
 */
const settingsFailed = ref(false)
const settingsLoaded = ref(false)
const advOpen = ref(false)

async function loadSettings() {
  try {
    const s = await settingsApi.get()
    // 响应体不是站点开关（例如静态主机把 /api/v1/settings 回退成 index.html）时，
    // 2xx 但不含 allowRegister → 不能把 undefined 当 false 判成「关闭注册」
    if (typeof s?.allowRegister !== 'boolean') throw new Error('malformed settings response')
    needCode.value = s.requireEmailVerify === true
    registerClosed.value = !s.allowRegister
  } catch {
    needCode.value = false
    settingsFailed.value = true
  } finally {
    settingsLoaded.value = true
  }
}
onMounted(loadSettings)

// ===== 邮箱验证码 =====
const code = useEmailCode()
const codeError = ref('')

async function sendCode() {
  codeError.value = ''
  const emailErr = validateEmail(form.email)
  if (emailErr) {
    fields.set('email', emailErr)
    focusField('email')
    return
  }
  if (!code.canSend()) return
  code.sending.value = true
  try {
    const r = await authApi.sendEmailCode(form.email.trim())
    code.start(r.cooldownSeconds)
    MessagePlugin.success(t('auth.codeSent'))
  } catch (e) {
    codeError.value = e instanceof ApiError ? e.message : t('auth.failed')
  } finally {
    code.sending.value = false
  }
}

function validate(): boolean {
  fields.clearAll()
  fields.set('username', validateUsername(form.username))
  fields.set('nickname', validateNickname(form.nickname))
  fields.set('password', validatePassword(form.password))
  fields.set('confirm', validateConfirm(form.password, form.confirm))
  if (needEmail.value) fields.set('email', validateEmail(form.email))
  if (needCode.value) fields.set('emailCode', validateCode(form.emailCode))
  const order: Field[] = ['username', 'nickname']
  if (needEmail.value) order.push('email')
  if (needCode.value) order.push('emailCode')
  order.push('password', 'confirm')
  focusField(order.find((f) => Boolean(fields.errors.value[f])))
  return !fields.hasAny()
}

function onSubmit(e?: Event) {
  e?.preventDefault()
  if (submit.pending.value || !validate()) return
  void submit
    .run(() =>
      auth.register(
        form.username.trim(),
        form.password,
        form.nickname.trim(),
        needEmail.value ? form.email.trim() : undefined,
        needCode.value ? form.emailCode.trim() : undefined,
        form.setupToken.trim() || undefined,
      ),
    )
    .then((ok) => {
      if (!ok) return
      MessagePlugin.success(t('auth.registered'))
      emit('success')
    })
}
</script>

<template>
  <div class="auth-form-wrap">
    <p v-if="!settingsLoaded" class="auth-notice" role="status">{{ t('common.loading') }}</p>

    <p v-else-if="settingsFailed" class="auth-notice" role="alert">{{ t('auth.settingsUnavailable') }}</p>

    <p v-else-if="registerClosed" class="auth-notice" role="status">{{ t('auth.registerClosed') }}</p>

    <form v-else class="auth-form" novalidate data-test="register-form" @submit="onSubmit">
      <div class="auth-field">
        <label class="field-label" for="reg-username">{{ t('auth.username') }}</label>
        <UiInput
          id="reg-username"
          :ref="setRef('username')"
          v-model="form.username"
          size="large"
          :maxlength="20"
          :placeholder="t('auth.username')"
          :invalid="Boolean(fields.errors.value.username)"
          clearable
          @update:model-value="fields.clear('username')"
        >
          <template #prefix-icon><i class="i-lucide-user" aria-hidden="true" /></template>
        </UiInput>
        <p v-if="fields.errors.value.username" class="auth-field__error" role="alert">
          {{ fields.message('username') }}
        </p>
      </div>

      <div class="auth-field">
        <label class="field-label" for="reg-nickname">{{ t('auth.nickname') }}</label>
        <UiInput
          id="reg-nickname"
          :ref="setRef('nickname')"
          v-model="form.nickname"
          size="large"
          :maxlength="20"
          :placeholder="t('auth.nickname')"
          :invalid="Boolean(fields.errors.value.nickname)"
          clearable
          @update:model-value="fields.clear('nickname')"
        />
        <p v-if="fields.errors.value.nickname" class="auth-field__error" role="alert">
          {{ fields.message('nickname') }}
        </p>
      </div>

      <!-- 站点开启邮箱验证时才出现：邮箱行 + 验证码行同时渲染 -->
      <template v-if="needEmail">
        <div class="auth-field">
          <label class="field-label" for="reg-email">{{ t('auth.email') }}</label>
          <UiInput
            id="reg-email"
            :ref="setRef('email')"
            v-model="form.email"
            size="large"
            type="email"
            :placeholder="t('auth.email')"
            :invalid="Boolean(fields.errors.value.email)"
            clearable
            @update:model-value="fields.clear('email')"
            @enter="needCode ? sendCode() : onSubmit()"
          >
            <template #prefix-icon><i class="i-lucide-mail" aria-hidden="true" /></template>
          </UiInput>
          <p v-if="fields.errors.value.email" class="auth-field__error" role="alert">
            {{ fields.message('email') }}
          </p>
        </div>

        <div v-if="needCode" class="auth-field" data-test="code-row">
          <label class="field-label" for="reg-code">{{ t('auth.emailCode') }}</label>
          <div class="code-row">
            <UiInput
              id="reg-code"
              :ref="setRef('emailCode')"
              v-model="form.emailCode"
              size="large"
              :maxlength="6"
              :placeholder="t('auth.emailCode')"
              :invalid="Boolean(fields.errors.value.emailCode)"
              class="code-row__input"
              @update:model-value="fields.clear('emailCode')"
              @enter="onSubmit()"
            />
            <UiButton
              variant="outline"
              size="large"
              class="code-row__btn"
              data-test="send-code"
              :loading="code.sending.value"
              :disabled="code.cooldown.value > 0"
              @click="sendCode"
            >
              {{ code.cooldown.value > 0 ? t('auth.resendIn', { n: code.cooldown.value }) : t('auth.sendCode') }}
            </UiButton>
          </div>
          <p v-if="fields.errors.value.emailCode" class="auth-field__error" role="alert">
            {{ fields.message('emailCode') }}
          </p>
          <p v-else-if="codeError" class="auth-field__error" role="alert">{{ codeError }}</p>
        </div>
      </template>

      <div class="auth-field">
        <label class="field-label" for="reg-password">{{ t('auth.password') }}</label>
        <UiPasswordInput
          id="reg-password"
          :ref="setRef('password')"
          v-model="form.password"
          :placeholder="t('auth.password')"
          :invalid="Boolean(fields.errors.value.password)"
          aria-label="password"
          @update:model-value="fields.clear('password')"
          @enter="onSubmit()"
        />
        <p v-if="fields.errors.value.password" class="auth-field__error" role="alert">
          {{ fields.message('password') }}
        </p>
      </div>

      <div class="auth-field">
        <label class="field-label" for="reg-confirm">{{ t('auth.confirmPassword') }}</label>
        <UiPasswordInput
          id="reg-confirm"
          :ref="setRef('confirm')"
          v-model="form.confirm"
          :placeholder="t('auth.confirmPassword')"
          :invalid="Boolean(fields.errors.value.confirm)"
          aria-label="confirm-password"
          @update:model-value="fields.clear('confirm')"
          @enter="onSubmit()"
        />
        <p v-if="fields.errors.value.confirm" class="auth-field__error" role="alert">
          {{ fields.message('confirm') }}
        </p>
      </div>

      <!-- 安装令牌折叠进「首次部署」 -->
      <div class="adv">
        <button type="button" class="adv__toggle" :aria-expanded="advOpen" @click="advOpen = !advOpen">
          <i
            class="adv__chevron i-lucide-chevron-right"
            :class="{ 'adv__chevron--open': advOpen }"
            aria-hidden="true"
          />
          {{ t('auth.advToggle') }}
        </button>
        <template v-if="advOpen">
          <div class="auth-field adv__field">
            <label class="field-label" for="reg-setup">{{ t('auth.setupToken') }}</label>
            <UiInput id="reg-setup" v-model="form.setupToken" :placeholder="t('auth.setupToken')" clearable />
          </div>
          <p class="adv__hint">{{ t('auth.advHint') }}</p>
        </template>
      </div>

      <p v-if="submit.error.value" class="auth-alert" role="alert">{{ submit.error.value }}</p>

      <UiButton theme="primary" type="submit" block size="large" :loading="submit.pending.value">
        {{ t('auth.register') }}
      </UiButton>
      <p class="auth-terms">{{ t('auth.terms') }}</p>
    </form>
  </div>
</template>

<style scoped>
.code-row {
  display: flex;
  align-items: center;
  gap: var(--mc-sp-2);
}

.code-row__input {
  flex: 1;
  min-width: 0;
}

.code-row__btn {
  flex-shrink: 0;
  white-space: nowrap;
}

/* First-deploy fold-out: the setup token lives here */
.adv {
  border-top: 1px solid var(--mc-hairline);
  padding-top: var(--mc-sp-3);
}

.adv__toggle {
  display: inline-flex;
  align-items: center;
  gap: var(--mc-sp-1);
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
  cursor: pointer;
}

.adv__toggle:hover {
  color: var(--td-brand-color);
}

.adv__toggle:focus-visible {
  outline: none;
  border-radius: var(--mc-radius-sm);
  box-shadow: 0 0 0 2px var(--mc-brand-ring);
}

.adv__chevron {
  transition: transform var(--mc-dur-instant) var(--mc-ease-out);
}

.adv__chevron--open {
  transform: rotate(90deg);
}

.adv__field {
  margin-top: var(--mc-sp-3);
}

.adv__hint {
  margin: var(--mc-sp-2) 0 0;
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
  color: var(--td-text-color-secondary);
}

.auth-terms {
  margin: 0;
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
  color: var(--td-text-color-secondary);
  text-align: center;
}

@media (prefers-reduced-motion: reduce) {
  .adv__chevron {
    transition: none;
  }
}
</style>