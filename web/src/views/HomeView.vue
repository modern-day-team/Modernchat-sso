<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AuthSplit from '@/components/auth/AuthSplit.vue'
import { Form as TForm, FormItem as TFormItem, MessagePlugin } from 'tdesign-vue-next'
import type { FormProps } from 'tdesign-vue-next'

import { authApi, settingsApi, versionApi } from '@/api'
import { ApiError } from '@/api/client'
import { setLang, type Lang } from '@/i18n'
import { useTheme, type ThemeMode } from '@/composables/useTheme'
import UiButton from '@/components/ui/UiButton.vue'
import UiInput from '@/components/ui/UiInput.vue'
import UiSwitch from '@/components/ui/UiSwitch.vue'
import UiTag from '@/components/ui/UiTag.vue'
import { useAuthStore } from '@/stores/auth'

const { t, locale } = useI18n()
const router = useRouter()
const auth = useAuthStore()

// ===== 偏好：外观（亮/暗）与语言 =====
const { mode: themeMode, setTheme } = useTheme()
const dark = computed({
  get: () => themeMode.value === 'dark',
  set: (v: boolean) => setTheme((v ? 'dark' : 'light') as ThemeMode),
})

const lang = computed<Lang>(() => locale.value as Lang)

function toggleLang() {
  setLang(lang.value === 'zh-CN' ? 'en-US' : 'zh-CN')
}

// ===== 资料：改昵称 / 换绑邮箱 =====
const profileForm = reactive({ nickname: '', email: '', emailCode: '' })
const profileSaving = ref(false)
const emailError = ref('')
const requireEmailVerify = ref(false)
const emailHint = computed(() => {
  if (requireEmailVerify.value && emailChanged.value && !profileForm.emailCode) {
    return t('home.emailCodeRequired')
  }
  return ''
})
const emailChanged = computed(() => {
  const cur = auth.user?.email ?? ''
  return profileForm.email.trim() !== '' && profileForm.email.trim() !== cur
})

async function onSaveProfile() {
  if (profileSaving.value) return
  emailError.value = ''
  const nickname = profileForm.nickname.trim()
  if (nickname && nickname.length > 20) {
    emailError.value = t('home.nicknameTooLong')
    return
  }
  if (emailChanged.value && !emailHint.value) {
    // 站点要求邮箱验证但未填验证码：阻止提交
    emailError.value = t('home.emailCodeRequired')
    return
  }
  profileSaving.value = true
  try {
    await authApi.updateProfile({
      nickname: nickname || undefined,
      email: emailChanged.value ? profileForm.email.trim() : undefined,
      emailCode: emailChanged.value ? profileForm.emailCode.trim() || undefined : undefined,
    })
    MessagePlugin.success(t('home.profileSaved'))
    await auth.fetchMe()
    profileForm.nickname = ''
    profileForm.email = ''
    profileForm.emailCode = ''
  } catch (e) {
    emailError.value = e instanceof ApiError ? e.message : t('auth.failed')
  } finally {
    profileSaving.value = false
  }
}

// ===== 版本信息（公开接口，取不到不阻塞页面） =====
const version = ref('')
onMounted(async () => {
  try {
    version.value = (await versionApi.get()).version
  } catch {
    version.value = ''
  }
  // 站点公开开关：决定换绑邮箱是否要验证码
  try {
    requireEmailVerify.value = (await settingsApi.get()).requireEmailVerify
  } catch {
    requireEmailVerify.value = false
  }
})

// 进入门户即拉取最新资料；401 由 client 统一清理并带回登录页
onMounted(() => {
  void auth.fetchMe()
})

async function onLogout() {
  await auth.logout()
  MessagePlugin.success(t('home.loggedOut'))
  void router.push('/login')
}

// ===== 自身改密（成功后全端失效，需重新登录） =====
const pwdForm = reactive({ oldPassword: '', newPassword: '', confirm: '' })
const showPwd = reactive({ oldPassword: false, newPassword: false, confirm: false })
const pwdLoading = ref(false)
const showPwdForm = ref(false)

const pwdRules: FormProps['rules'] = {
  oldPassword: [{ required: true, message: t('auth.required') }],
  newPassword: [
    { required: true, message: t('auth.required') },
    { min: 6, max: 72, message: t('auth.passwordLen') },
  ],
  confirm: [
    {
      required: true,
      validator: (v: string) => v === pwdForm.newPassword,
      message: t('auth.pwdMismatch'),
    },
  ],
}

function onPwdSubmit({ validateResult }: { validateResult: boolean | Record<string, unknown> }) {
  if (validateResult !== true || pwdLoading.value) return
  pwdLoading.value = true
  authApi
    .changePassword(pwdForm.oldPassword, pwdForm.newPassword)
    .then(() => {
      MessagePlugin.success(t('home.pwdChanged'))
      // tv 已 bump：本地会话立即失效，清态回登录页
      return auth.logout()
    })
    .then(() => {
      void router.push('/login')
    })
    .catch((e: unknown) => {
      MessagePlugin.error(e instanceof ApiError ? e.message : t('auth.failed'))
    })
    .finally(() => {
      pwdLoading.value = false
    })
}
</script>

<template>
  <AuthSplit app-name="Modernchat SSO" mark-text="S" :subtitle="t('app.subtitle')" :facts="[t('auth.fact1'), t('auth.fact2'), t('auth.fact3')]">
  <main class="auth-card">
    <h1 class="auth-card__title">{{ t('home.title') }}</h1>
    <div class="home-user">
      <span class="home-user__avatar" :style="{ background: auth.user?.avatarColor }">
        {{ auth.user?.nickname?.slice(0, 1) || '?' }}
      </span>
      <div class="home-user__meta">
        <div class="home-user__name">{{ auth.user?.nickname }}（@{{ auth.user?.username }}）</div>
        <div class="home-user__sub">{{ auth.user?.email || t('home.noEmail') }}</div>
      </div>
      <UiTag :theme="auth.user?.role === 'admin' ? 'primary' : 'default'">
        {{ auth.user?.role }}
      </UiTag>
    </div>
    <!-- 偏好卡：外观（暗色）与语言切换 -->
    <section class="pref-card">
      <h2 class="pref-card__title">{{ t('home.preferences') }}</h2>
      <div class="pref-card__row">
        <span class="pref-card__label" id="pref-dark-label">{{ t('home.darkMode') }}</span>
        <UiSwitch :value="dark" @change="(v: boolean) => (dark = v)" />
      </div>
      <div class="pref-card__row">
        <span class="pref-card__label">{{ t('home.language') }}</span>
        <UiButton variant="outline" size="small" @click="toggleLang">
          {{ t('home.langToggle') }}
        </UiButton>
      </div>
    </section>

    <!-- 资料卡：改昵称 / 换绑邮箱 -->
    <section class="pref-card">
      <h2 class="pref-card__title">{{ t('home.profile') }}</h2>
      <label class="pref-card__row pref-card__row--block" for="f-nickname">
        <span class="pref-card__label">{{ t('home.nickname') }}</span>
        <UiInput id="f-nickname" v-model="profileForm.nickname" :placeholder="auth.user?.nickname || ''" :maxlength="20" />
      </label>
      <label class="pref-card__row pref-card__row--block" for="f-email">
        <span class="pref-card__label">{{ t('home.email') }}（{{ auth.user?.emailVerified ? t('home.verified') : t('home.unverified') }}）</span>
        <UiInput
          id="f-email"
          v-model="profileForm.email"
          type="email"
          :placeholder="auth.user?.email || t('home.emailPlaceholder')"
          :invalid="emailError !== ''"
        />
      </label>
      <label v-if="emailChanged" class="pref-card__row pref-card__row--block" for="f-email-code">
        <span class="pref-card__label">{{ t('home.emailCode') }}</span>
        <UiInput id="f-email-code" v-model="profileForm.emailCode" :placeholder="t('home.emailCodePlaceholder')" />
      </label>
      <p v-if="emailError" class="pref-card__error" role="alert">{{ emailError }}</p>
      <p v-else-if="emailHint" class="pref-card__hint">{{ emailHint }}</p>
      <UiButton theme="primary" block :loading="profileSaving" @click="onSaveProfile">
        {{ t('home.saveProfile') }}
      </UiButton>
    </section>

    <!-- 能力导览：这个门户能为项目组做什么 -->
    <section class="feat-card">
      <h2 class="feat-card__title">{{ t('home.capabilities') }}</h2>
      <ul class="feat-list">
        <li class="feat-list__item">
          <span class="feat-list__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4 6v6c0 5 3.5 8.5 8 9 4.5-.5 8-4 8-9V6l-8-3Z" /><path d="m9 12 2 2 4-4" /></svg>
          </span>
          <div>
            <div class="feat-list__name">{{ t('home.featSingleSignOn') }}</div>
            <div class="feat-list__desc">{{ t('home.featSingleSignOnDesc') }}</div>
          </div>
        </li>
        <li class="feat-list__item">
          <span class="feat-list__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><path d="M8 12h8M12 8v8" /></svg>
          </span>
          <div>
            <div class="feat-list__name">{{ t('home.featSharedAuth') }}</div>
            <div class="feat-list__desc">{{ t('home.featSharedAuthDesc') }}</div>
          </div>
        </li>
        <li class="feat-list__item">
          <span class="feat-list__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M4 12h10M4 17h7" /><circle cx="18" cy="17" r="3" /></svg>
          </span>
          <div>
            <div class="feat-list__name">{{ t('home.featUnifiedMgmt') }}</div>
            <div class="feat-list__desc">{{ t('home.featUnifiedMgmtDesc') }}</div>
          </div>
        </li>
      </ul>
    </section>
    <p class="home-hint">{{ t('home.hint') }}</p>
    <UiButton v-if="auth.user?.role === 'admin'" variant="outline" block @click="router.push('/admin')">
      {{ t('home.adminConsole') }}
    </UiButton>
    <UiButton class="home-gap" variant="outline" block @click="showPwdForm = !showPwdForm">
      {{ t('home.changePassword') }}
    </UiButton>
    <TForm
      v-if="showPwdForm"
      class="pwd-form"
      :data="pwdForm"
      :rules="pwdRules"
      label-width="0"
      @submit="onPwdSubmit"
    >
      <TFormItem name="oldPassword">
        <label class="field-label" for="f-oldPassword">{{ t('home.oldPassword') }}</label>
        <UiInput id="f-oldPassword"
          size="large"
          v-model="pwdForm.oldPassword"
          :type="showPwd['oldPassword'] ? 'text' : 'password'"
          :placeholder="t('home.oldPassword')"
          :aria-label="t('home.oldPassword')"
          clearable
        >
          <template #suffix>
            <button type="button" class="eye-btn" :aria-label="showPwd['oldPassword'] ? t('auth.hidePwd') : t('auth.showPwd')" :aria-pressed="showPwd['oldPassword']" @click="showPwd['oldPassword'] = !showPwd['oldPassword']">
              <i :class="showPwd['oldPassword'] ? 'i-lucide-eye' : 'i-lucide-eye-off'" aria-hidden="true" />
            </button>
          </template>
        </UiInput>
      </TFormItem>
      <TFormItem name="newPassword">
        <label class="field-label" for="f-newPassword">{{ t('home.newPassword') }}</label>
        <UiInput id="f-newPassword"
          size="large"
          v-model="pwdForm.newPassword"
          :type="showPwd['newPassword'] ? 'text' : 'password'"
          :placeholder="t('home.newPassword')"
          :aria-label="t('home.newPassword')"
          clearable
        >
          <template #suffix>
            <button type="button" class="eye-btn" :aria-label="showPwd['newPassword'] ? t('auth.hidePwd') : t('auth.showPwd')" :aria-pressed="showPwd['newPassword']" @click="showPwd['newPassword'] = !showPwd['newPassword']">
              <i :class="showPwd['newPassword'] ? 'i-lucide-eye' : 'i-lucide-eye-off'" aria-hidden="true" />
            </button>
          </template>
        </UiInput>
      </TFormItem>
      <TFormItem name="confirm">
        <label class="field-label" for="f-confirm">{{ t('auth.confirmPassword') }}</label>
        <UiInput id="f-confirm"
          size="large"
          v-model="pwdForm.confirm"
          :type="showPwd['confirm'] ? 'text' : 'password'"
          :placeholder="t('home.confirmNew')"
          :aria-label="t('home.confirmNew')"
          clearable
        >
          <template #suffix>
            <button type="button" class="eye-btn" :aria-label="showPwd['confirm'] ? t('auth.hidePwd') : t('auth.showPwd')" :aria-pressed="showPwd['confirm']" @click="showPwd['confirm'] = !showPwd['confirm']">
              <i :class="showPwd['confirm'] ? 'i-lucide-eye' : 'i-lucide-eye-off'" aria-hidden="true" />
            </button>
          </template>
        </UiInput>
      </TFormItem>
      <UiButton theme="primary" type="submit" block size="large" :loading="pwdLoading">
        {{ t('home.pwdSubmit') }}
      </UiButton>
    </TForm>
    <p class="home-hint home-hint--gap">{{ t('home.logoutHint') }}</p>
    <p v-if="version" class="home-version">{{ t('home.version') }} {{ version }}</p>
    <UiButton theme="danger" variant="outline" block @click="onLogout">
      {{ t('home.logout') }}
    </UiButton>
  </main>
  </AuthSplit>
</template>

<style scoped>

/* 表单列的表面由 AuthSplit 分屏容器提供，卡片本身只负责内容宽度 */
.auth-card {
  width: 100%;
  max-width: 380px;
  margin-inline: auto;
}

.auth-card__title {
  font-size: var(--mc-fs-heading);
  font-weight: 600;
  line-height: var(--mc-lh-tight);
  letter-spacing: -0.02em;
  text-align: center;
  margin: 0 0 var(--mc-sp-6);
}

.home-user {
  display: flex;
  align-items: center;
  gap: var(--mc-sp-3);
  padding: var(--mc-sp-3);
  border-radius: var(--mc-radius-md);
  background: var(--td-bg-color-secondarycontainer);
}

.home-user__avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--td-text-color-anti);
  font-weight: 600;
  flex-shrink: 0;
  font-size: var(--mc-fs-title);
}

.home-user__meta {
  flex: 1;
  min-width: 0;
}

.home-user__name {
  font-size: var(--mc-fs-emphasis);
  font-weight: 600;
  line-height: var(--mc-lh-snug);
  overflow-wrap: anywhere;
}

.home-user__sub {
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-snug);
  color: var(--td-text-color-secondary);
  overflow-wrap: anywhere;
}

.home-hint {
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
  line-height: var(--mc-lh-normal);
  margin: var(--mc-sp-4) 0 var(--mc-sp-5);
}

.home-hint--gap {
  margin-top: var(--mc-sp-5);
}

.home-gap {
  margin-top: var(--mc-sp-2);
}

/* 偏好卡：外观与语言 */
.pref-card {
  border: 1px solid var(--mc-hairline);
  border-radius: var(--mc-radius-md);
  padding: var(--mc-sp-3) var(--mc-sp-4);
  margin-bottom: var(--mc-sp-5);
}

.pref-card__title {
  font-size: var(--mc-fs-sm);
  font-weight: 600;
  color: var(--td-text-color-secondary);
  margin: 0 0 var(--mc-sp-3);
}

.pref-card__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-block: var(--mc-sp-1);
}

.pref-card__label {
  font-size: var(--mc-fs-body);
  color: var(--td-text-color-primary);
}

.pref-card__row--block {
  flex-direction: column;
  align-items: stretch;
  gap: var(--mc-sp-1);
}

.pref-card__error {
  margin: 0 0 var(--mc-sp-2);
  font-size: var(--mc-fs-sm);
  color: var(--td-error-color);
}

.pref-card__hint {
  margin: 0 0 var(--mc-sp-2);
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
}

.home-version {
  margin: var(--mc-sp-3) 0 0;
  font-size: var(--mc-fs-caption);
  color: var(--td-text-color-placeholder);
  text-align: center;
}

/* 能力导览卡 */
.feat-card {
  border: 1px solid var(--mc-hairline);
  border-radius: var(--mc-radius-md);
  padding: var(--mc-sp-3) var(--mc-sp-4);
  margin-bottom: var(--mc-sp-5);
}

.feat-card__title {
  font-size: var(--mc-fs-sm);
  font-weight: 600;
  color: var(--td-text-color-secondary);
  margin: 0 0 var(--mc-sp-3);
}

.feat-list {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-2);
}

.feat-list__item {
  display: flex;
  align-items: flex-start;
  gap: var(--mc-sp-3);
}

.feat-list__icon {
  width: 30px;
  height: 30px;
  border-radius: var(--mc-radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: var(--mc-brand-soft);
  color: var(--td-brand-color);
}

.feat-list__name {
  font-size: var(--mc-fs-body);
  font-weight: 600;
  line-height: var(--mc-lh-snug);
}

.feat-list__desc {
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
  line-height: var(--mc-lh-snug);
}

/* 密码可见性切换（与登录/注册页同款） */
.eye-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin-right: calc(var(--mc-sp-1) * -1);
  font-size: 16px;
  border: none;
  border-radius: var(--mc-radius-sm);
  background: transparent;
  color: var(--td-text-color-secondary);
  cursor: pointer;
}

.eye-btn:hover {
  color: var(--td-text-color-primary);
  background: var(--td-bg-color-container-hover);
}

.eye-btn:focus-visible {
  outline: 2px solid var(--td-brand-color);
  outline-offset: 1px;
}

.pwd-form {
  margin-top: var(--mc-sp-4);
  padding-top: var(--mc-sp-4);
  border-top: 1px solid var(--mc-hairline);
}
</style>
