<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AuthSplit from '@/components/auth/AuthSplit.vue'
import { Form as TForm, FormItem as TFormItem, MessagePlugin } from 'tdesign-vue-next'
import type { FormProps } from 'tdesign-vue-next'

import { ApiError } from '@/api/client'
import UiButton from '@/components/ui/UiButton.vue'
import UiInput from '@/components/ui/UiInput.vue'
import { useAuthStore } from '@/stores/auth'

const { t } = useI18n()
const router = useRouter()
const route = useRoute()
const auth = useAuthStore()

const form = reactive({ username: '', password: '' })
const loading = ref(false)
/* 提交失败的内联错误：比 toast 更靠近表单且不自动消失（toast 仍保留给全局观察） */
const error = ref('')
// 密码可见性切换
const showPwd = ref(false)

const rules: FormProps['rules'] = {
  username: [{ required: true, message: t('auth.usernameRequired') }],
  password: [{ required: true, message: t('auth.passwordRequired') }],
}

/** 登录成功后回来源页（client 在 401 时会带 ?redirect=... 回来） */
function afterLogin() {
  const q = route.query.redirect
  const redirect = typeof q === 'string' && q.startsWith('/') ? q : '/'
  void router.push(redirect)
}

/** TForm 的 submit：Enter 与按钮统一走校验→提交（沿用主仓库 AuthView 模式） */
function onSubmit({ validateResult }: { validateResult: boolean | Record<string, unknown> }) {
  if (validateResult !== true || loading.value) return
  loading.value = true
  error.value = ''
  auth
    .login(form.username, form.password)
    .then(afterLogin)
    .catch((e: unknown) => {
      error.value = e instanceof ApiError ? e.message : t('auth.failed')
      MessagePlugin.error(error.value)
    })
    .finally(() => {
      loading.value = false
    })
}
</script>

<template>
  <AuthSplit app-name="Modernchat SSO" mark-text="S" :subtitle="t('app.subtitle')" :facts="[t('auth.fact1'), t('auth.fact2'), t('auth.fact3')]">
  <main class="auth-card">
    <div class="auth-card__mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <rect x="4" y="10" width="16" height="10" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        <circle cx="12" cy="15" r="1" fill="currentColor" stroke="none" />
      </svg>
    </div>
    <h1 class="auth-card__title">{{ t('auth.welcomeBack') }}</h1>
    <p class="auth-card__subtitle">{{ t('auth.loginSubtitle') }}</p>
    <!-- 品牌署名：与锁图标一起建立「项目组账号」的信任感 -->
    <p class="auth-card__brand-name">{{ t('app.name') }}</p>

    <TForm :data="form" :rules="rules" label-width="0" @submit="onSubmit">
      <TFormItem name="username">
        <label class="field-label" for="f-username">{{ t('auth.username') }}</label>
        <UiInput id="f-username" size="large" v-model="form.username" :placeholder="t('auth.username')" clearable ariaLabel="username" />
      </TFormItem>
      <TFormItem name="password">
        <label class="field-label" for="f-password">{{ t('auth.password') }}</label>
        <UiInput id="f-password"
          size="large"
          v-model="form.password"
          :type="showPwd ? 'text' : 'password'"
          :placeholder="t('auth.password')"
          clearable
          ariaLabel="password"
        >
          <template #suffix>
            <button type="button" class="eye-btn" :aria-label="showPwd ? t('auth.hidePwd') : t('auth.showPwd')" :aria-pressed="showPwd" @click="showPwd = !showPwd">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <template v-if="showPwd">
                  <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
                  <circle cx="12" cy="12" r="2.6" />
                </template>
                <template v-else>
                  <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
                  <circle cx="12" cy="12" r="2.6" />
                  <line x1="4" y1="4" x2="20" y2="20" />
                </template>
              </svg>
            </button>
          </template>
        </UiInput>
      </TFormItem>
      <!-- 提交失败的持久内联提示（错误说明靠近表单，不随 toast 消失） -->
      <p v-if="error" class="auth-card__error" role="alert">{{ error }}</p>
      <UiButton theme="primary" type="submit" block size="large" :loading="loading" class="auth-card__submit">
        {{ t('auth.login') }}
      </UiButton>
    </TForm>

    <div class="auth-card__divider" />
    <p class="auth-card__footer">
      {{ t('auth.noAccount') }}
      <!-- 主操作链接：品牌色 + 中等字重，弱化「忘记密码」的视觉权重 -->
      <router-link to="/register" class="auth-card__register-link">{{ t('auth.toRegister') }}</router-link>
    </p>
    <router-link class="auth-card__forgot" to="/forgot">{{ t('auth.forgotLink') }}</router-link>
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

.auth-card__mark {
  width: var(--mc-ctl-lg);
  height: var(--mc-ctl-lg);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto var(--mc-sp-4);
  border-radius: var(--mc-radius-md);
  background: var(--mc-brand-soft);
  color: var(--td-brand-color);
}

.auth-card__title {
  font-size: var(--mc-fs-heading);
  font-weight: 600;
  line-height: var(--mc-lh-tight);
  text-align: center;
  letter-spacing: -0.02em;
  margin: 0;
}

/* 品牌署名：与锁图标一起建立「项目组账号」的信任感 */
.auth-card__brand-name {
  text-align: center;
  font-size: var(--mc-fs-caption);
  font-weight: 500;
  color: var(--td-text-color-placeholder);
  letter-spacing: 0.02em;
  margin: var(--mc-sp-1) 0 0;
}

.auth-card__subtitle {
  text-align: center;
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
  margin: var(--mc-sp-1) 0 var(--mc-sp-6);
}

/* 表单项间距放宽一格（与注册页一致），错误提示出现时不显得贴 */
:deep(.t-form__item) {
  margin-bottom: var(--mc-sp-5);
}

/* 校验错误文案与输入框拉开一点，避免贴脸 */
:deep(.t-input__extra) {
  margin-top: var(--mc-sp-2);
}

.auth-card__submit {
  margin-top: var(--mc-sp-6); /* 再降一档：与错误提示/密码框拉开，不再重叠 */
}

.auth-card__error {
  margin: var(--mc-sp-2) 0 0;
  padding: var(--mc-sp-2) var(--mc-sp-3);
  border-radius: var(--mc-radius-sm);
  background: var(--td-error-color-1, rgba(227, 77, 89, 0.08));
  color: var(--td-error-color);
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
}

.auth-card__divider {
  height: 1px;
  background: var(--mc-hairline);
  margin: var(--mc-sp-6) 0 var(--mc-sp-4);
}

.auth-card__footer {
  text-align: center;
  font-size: var(--mc-fs-body);
  color: var(--td-text-color-secondary);
  margin: 0;
}

.auth-card__footer a {
  color: var(--td-brand-color);
  font-weight: 500;
}

/* 主操作链接：比忘记密码更重的一档 */
.auth-card__register-link {
  font-weight: 600;
}

.auth-card__footer a:hover,
.auth-card__forgot:hover {
  color: var(--td-brand-color-hover);
}

.auth-card__forgot {
  display: block;
  text-align: center;
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-placeholder); /* 辅助链接：比 footer 主链接弱一档 */
  margin-top: var(--mc-sp-2);
  transition: color var(--mc-dur-instant) var(--mc-ease-out);
}

/* 密码可见性切换按钮（UiInput #suffix 内，与注册页同款） */
.eye-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px; /* 触控热区：足量点击面积 */
  height: 28px;
  margin-right: calc(var(--mc-sp-1) * -1);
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
</style>
