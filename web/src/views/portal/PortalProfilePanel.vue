<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { authApi } from '@/api'
import { ApiError } from '@/api/client'
import UiButton from '@/components/ui/UiButton.vue'
import UiInput from '@/components/ui/UiInput.vue'
import UiTag from '@/components/ui/UiTag.vue'
import { MessagePlugin } from '@/components/ui/feedback'
import { useEmailCode } from '@/composables/useEmailCode'
import { useFieldFocus } from '@/composables/useFieldFocus'
import { validateCode, validateEmail, validateNickname } from '@/composables/validation'
import { useAuthStore } from '@/stores/auth'

/**
 * 资料面板：改昵称 / 换绑邮箱（对齐基准 SettingsView.vue:827-896 的 settings-card 写法）。
 *
 * - 换绑邮箱：站点要求邮箱验证时出现验证码行（读取失败按 requireEmailVerify=true 处理，
 *   后端要求时不会因缺码白试）；验证码行的发送按钮与注册页共用 useEmailCode
 * - 校验：昵称长度、邮箱格式、验证码必填都在提交前挡下，错误紧贴字段
 * - 提交失败：role=alert 内联横幅；成功：fetchMe 刷新身份并 toast 一次
 */
const props = defineProps<{
  requireEmailVerify: boolean
  settingsFailed: boolean
}>()

const { t } = useI18n()
const auth = useAuthStore()
const { setRef, focusField } = useFieldFocus<'nickname' | 'email' | 'emailCode'>()

const form = reactive({ nickname: '', email: '', emailCode: '' })
const errors = reactive<{ nickname: string; email: string; emailCode: string }>({
  nickname: '',
  email: '',
  emailCode: '',
})
const sendError = ref('')
const saving = ref(false)
const submitError = ref('')
const savedHint = ref('')
const code = useEmailCode()

/** 邮箱确有变更（留空 = 不改） */
const emailChanged = computed(() => {
  const next = form.email.trim()
  return next !== '' && next !== (auth.user?.email ?? '')
})
const needCode = computed(() => props.requireEmailVerify && emailChanged.value)

function clearErrors() {
  errors.nickname = ''
  errors.email = ''
  errors.emailCode = ''
  submitError.value = ''
  savedHint.value = ''
  sendError.value = ''
}

function validate(): boolean {
  clearErrors()
  const nick = validateNickname(form.nickname)
  if (nick) errors.nickname = nick
  if (form.email.trim()) {
    const emailErr = validateEmail(form.email)
    if (emailErr) errors.email = emailErr
    else if (needCode.value) {
      const codeErr = validateCode(form.emailCode)
      if (codeErr) errors.emailCode = codeErr
    }
  }
  const first = errors.nickname ? 'nickname' : errors.email ? 'email' : errors.emailCode ? 'emailCode' : null
  focusField(first)
  return !first
}

async function sendCode() {
  sendError.value = ''
  errors.email = ''
  const emailErr = validateEmail(form.email)
  if (emailErr) {
    errors.email = emailErr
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
    sendError.value = e instanceof ApiError ? e.message : t('auth.failed')
  } finally {
    code.sending.value = false
  }
}

async function save() {
  if (saving.value || !validate()) return
  saving.value = true
  try {
    await authApi.updateProfile({
      nickname: form.nickname.trim() || undefined,
      email: emailChanged.value ? form.email.trim() : undefined,
      emailCode: needCode.value ? form.emailCode.trim() : undefined,
    })
    await auth.fetchMe()
    form.nickname = ''
    form.email = ''
    form.emailCode = ''
    savedHint.value = t('home.profileSaved')
    MessagePlugin.success(t('home.profileSaved'))
  } catch (e) {
    submitError.value = e instanceof ApiError ? e.message : t('auth.failed')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="mc-panel profile">
    <!-- Title + current email verification state: visible at a glance -->
    <div class="profile__head">
      <h2 class="mc-panel__title">{{ t('home.profile') }}</h2>
      <span v-if="auth.user?.email" class="profile__email-state">{{ auth.user.email }}</span>
      <UiTag v-if="auth.user?.email" :theme="auth.user.emailVerified ? 'success' : 'default'" variant="outline">
        {{ auth.user.emailVerified ? t('home.verified') : t('home.unverified') }}
      </UiTag>
      <span v-else class="profile__email-state">{{ t('home.noEmail') }}</span>
    </div>

    <form class="profile__form" novalidate @submit.prevent="save">
      <div class="auth-field">
        <label class="field-label" for="portal-nickname">{{ t('home.nickname') }}</label>
        <UiInput
          id="portal-nickname"
          :ref="setRef('nickname')"
          v-model="form.nickname"
          :maxlength="20"
          :placeholder="auth.user?.nickname || ''"
          :invalid="Boolean(errors.nickname)"
          @update:model-value="errors.nickname = ''"
        />
        <p v-if="errors.nickname" class="auth-field__error" role="alert">{{ t(errors.nickname) }}</p>
      </div>

      <div class="auth-field">
        <label class="field-label" for="portal-email">{{ t('home.email') }}</label>
        <UiInput
          id="portal-email"
          :ref="setRef('email')"
          v-model="form.email"
          type="email"
          :placeholder="auth.user?.email || t('home.emailPlaceholder')"
          :invalid="Boolean(errors.email)"
          @update:model-value="errors.email = ''"
        />
        <p v-if="errors.email" class="auth-field__error" role="alert">{{ t(errors.email) }}</p>
      </div>

      <!-- Code row only when the site requires email verify and the email changes -->
      <div v-if="needCode" class="auth-field">
        <label class="field-label" for="portal-email-code">{{ t('home.emailCode') }}</label>
        <div class="code-row">
          <UiInput
            id="portal-email-code"
            :ref="setRef('emailCode')"
            v-model="form.emailCode"
            :maxlength="6"
            :placeholder="t('home.emailCodePlaceholder')"
            :invalid="Boolean(errors.emailCode)"
            class="code-row__input"
            @update:model-value="errors.emailCode = ''"
          />
          <UiButton
            variant="outline"
            class="code-row__btn"
            :loading="code.sending.value"
            :disabled="code.cooldown.value > 0"
            @click="sendCode"
          >
            {{ code.cooldown.value > 0 ? t('auth.resendIn', { n: code.cooldown.value }) : t('auth.sendCode') }}
          </UiButton>
        </div>
        <p v-if="errors.emailCode" class="auth-field__error" role="alert">{{ t(errors.emailCode) }}</p>
        <p v-else-if="sendError" class="auth-field__error" role="alert">{{ sendError }}</p>
      </div>

      <p v-if="props.settingsFailed" class="profile__hint" role="status">{{ t('home.securityLoadFailed') }}</p>
      <p v-if="submitError" class="auth-alert" role="alert">{{ submitError }}</p>
      <p v-else-if="savedHint" class="profile__saved" role="status">{{ savedHint }}</p>

      <UiButton theme="primary" type="submit" block :loading="saving">{{ t('home.saveProfile') }}</UiButton>
    </form>
  </section>
</template>

<style scoped>
.profile {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-4);
}

.profile__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--mc-sp-2);
}

.profile__email-state {
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
  overflow-wrap: anywhere;
}

.profile__form {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-4);
}

.profile__hint {
  margin: 0;
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
  color: var(--td-text-color-secondary);
}

.profile__saved {
  margin: 0;
  font-size: var(--mc-fs-sm);
  color: var(--td-success-color);
}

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
</style>