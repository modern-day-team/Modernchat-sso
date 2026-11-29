<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AuthSplit from '@/components/auth/AuthSplit.vue'
import { Form as TForm, FormItem as TFormItem, MessagePlugin } from 'tdesign-vue-next'
import type { FormProps } from 'tdesign-vue-next'

import { authApi, settingsApi } from '@/api'
import { ApiError } from '@/api/client'
import UiButton from '@/components/ui/UiButton.vue'
import UiInput from '@/components/ui/UiInput.vue'
import { useAuthStore } from '@/stores/auth'

const { t } = useI18n()
const router = useRouter()
const auth = useAuthStore()

const form = reactive({ username: '', password: '', confirm: '', nickname: '', email: '', emailCode: '', setupToken: '' })
const loading = ref(false)

// 密码可见性切换（密码/确认密码各一个眼睛按钮）
const showPwd = ref(false)
const showConfirm = ref(false)

// 安装令牌折叠：普通用户不需要看到（仅首个注册账号需要），默认收起
const advOpen = ref(false)

// 站点开关（公开端点）：决定邮箱/验证码字段是否渲染与必填
const needEmail = ref(true)
const registerClosed = ref(false)

// 发送验证码冷却倒计时（秒）
const cooldown = ref(0)
let cooldownTimer: ReturnType<typeof setInterval> | undefined

onMounted(async () => {
  try {
    const s = await settingsApi.get()
    needEmail.value = s.requireEmailVerify
    registerClosed.value = !s.allowRegister
  } catch {
    /* 读不到开关按默认（需要邮箱验证）渲染 */
  }
})

onBeforeUnmount(() => {
  if (cooldownTimer) clearInterval(cooldownTimer)
})

function startCooldown(seconds: number) {
  cooldown.value = seconds
  cooldownTimer = setInterval(() => {
    cooldown.value -= 1
    if (cooldown.value <= 0 && cooldownTimer) clearInterval(cooldownTimer)
  }, 1000)
}

/** 发送验证码：冷却期内按钮禁用（服务端还有 60s 冷却双保险） */
async function onSendCode() {
  if (!form.email || cooldown.value > 0 || loading.value) return
  try {
    const r = await authApi.sendEmailCode(form.email)
    startCooldown(r.cooldownSeconds)
    MessagePlugin.success(t('auth.codeSent'))
  } catch (e: unknown) {
    MessagePlugin.error(e instanceof ApiError ? e.message : t('auth.failed'))
  }
}

const rules: FormProps['rules'] = {
  username: [
    { required: true, message: t('auth.usernameRequired') },
    { max: 20, message: t('auth.usernameMax') },
  ],
  email: needEmail.value
    ? [
        { required: true, message: t('auth.emailRequired') },
        { email: true, message: t('auth.emailInvalid') },
      ]
    : [],
  emailCode: needEmail.value ? [{ required: true, message: t('auth.emailCodeRequired') }] : [],
  password: [
    { required: true, message: t('auth.passwordRequired') },
    { min: 6, max: 72, message: t('auth.passwordLen') },
  ],
  confirm: [
    {
      required: true,
      validator: (v: string) => v === form.password,
      message: t('auth.pwdMismatch'),
    },
  ],
}

/** TForm 的 submit：Enter 与按钮统一走校验→提交（沿用主仓库 AuthView 模式） */
function onSubmit({ validateResult }: { validateResult: boolean | Record<string, unknown> }) {
  if (validateResult !== true || loading.value) return
  loading.value = true
  auth
    // 注册成功后 store 内自动登录
    .register(form.username, form.password, form.nickname, form.email, form.emailCode, form.setupToken)
    .then(() => {
      MessagePlugin.success(t('auth.registered'))
      void router.push('/')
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
  <main class="auth-card auth-card--enter">
    <h1 class="auth-card__title">{{ t('auth.register') }}</h1>
    <div v-if="registerClosed" class="auth-card__notice">{{ t('auth.registerClosed') }}</div>
    <TForm v-else :data="form" :rules="rules" label-width="0" @submit="onSubmit">
      <TFormItem name="username">
        <label class="field-label" for="f-username">{{ t('auth.username') }}</label>
        <UiInput id="f-username" size="large" v-model="form.username" :placeholder="t('auth.username')" :aria-label="t('auth.username')" clearable />
      </TFormItem>
      <TFormItem name="nickname">
        <label class="field-label" for="f-nickname">{{ t('auth.nickname') }}</label>
        <UiInput id="f-nickname" size="large" v-model="form.nickname" :placeholder="t('auth.nickname')" :aria-label="t('auth.nickname')" clearable />
      </TFormItem>
      <TFormItem name="email">
        <div class="code-row">
          <label class="field-label" for="f-email">{{ t('auth.email') }}</label>
          <UiInput id="f-email" size="large" v-model="form.email" type="email" :placeholder="t('auth.email')" :aria-label="t('auth.email')" clearable />
          <UiButton
            variant="outline"
            size="large"
            :disabled="cooldown > 0 || !form.email"
            class="code-row__btn"
            @click="onSendCode"
          >
            {{ cooldown > 0 ? t('auth.resendIn', { n: cooldown }) : t('auth.sendCode') }}
          </UiButton>
        </div>
      </TFormItem>
      <TFormItem v-if="needEmail" name="emailCode">
        <label class="field-label" for="f-emailcode">{{ t('auth.emailCode') }}</label>
        <UiInput id="f-emailcode" size="large" v-model="form.emailCode" :placeholder="t('auth.emailCode')" :aria-label="t('auth.emailCode')" :maxlength="6" />
      </TFormItem>
      <TFormItem name="password">
        <label class="field-label" for="f-password">{{ t('auth.password') }}</label>
        <UiInput id="f-password"
          size="large"
          v-model="form.password"
          :type="showPwd ? 'text' : 'password'"
          :placeholder="t('auth.password')"
          :aria-label="t('auth.password')"
          clearable
        >
          <template #suffix>
            <button type="button" class="eye-btn" :aria-label="showPwd ? t('auth.hidePwd') : t('auth.showPwd')" :aria-pressed="showPwd" @click="showPwd = !showPwd">
              <i :class="showPwd ? 'i-lucide-eye' : 'i-lucide-eye-off'" aria-hidden="true" />
            </button>
          </template>
        </UiInput>
      </TFormItem>
      <TFormItem name="confirm">
        <label class="field-label" for="f-confirm">{{ t('auth.confirmPassword') }}</label>
        <UiInput id="f-confirm"
          size="large"
          v-model="form.confirm"
          :type="showConfirm ? 'text' : 'password'"
          :placeholder="t('auth.confirmPassword')"
          :aria-label="t('auth.confirmPassword')"
          clearable>
          <template #suffix>
            <button type="button" class="eye-btn" :aria-label="showConfirm ? t('auth.hidePwd') : t('auth.showPwd')" :aria-pressed="showConfirm" @click="showConfirm = !showConfirm">
              <i :class="showConfirm ? 'i-lucide-eye' : 'i-lucide-eye-off'" aria-hidden="true" />
            </button>
          </template>
        </UiInput>
      </TFormItem>
      <!-- 安装令牌折叠进「首次部署」：普通注册流程不出现，避免认知负担 -->
      <div class="adv">
        <button type="button" class="adv__toggle" :aria-expanded="advOpen" @click="advOpen = !advOpen">
          <i :class="advOpen ? 'adv__chevron adv__chevron--open i-lucide-chevron-right' : 'adv__chevron i-lucide-chevron-right'" aria-hidden="true" />
          {{ t('auth.advToggle') }}
        </button>
        <TFormItem v-show="advOpen" name="setupToken">
          <label class="field-label" for="f-setuptoken">{{ t('auth.setupToken') }}</label>
          <UiInput id="f-setuptoken" size="large" v-model="form.setupToken" :placeholder="t('auth.setupToken')" :aria-label="t('auth.setupToken')" clearable />
        </TFormItem>
        <p v-show="advOpen" class="adv__hint">{{ t('auth.advHint') }}</p>
      </div>
      <UiButton theme="primary" type="submit" block size="large" :loading="loading">
        {{ t('auth.register') }}
      </UiButton>
      <p class="auth-card__terms">{{ t('auth.terms') }}</p>
    </TForm>
    <p class="auth-card__footer">
      <router-link to="/login">{{ t('auth.toLogin') }}</router-link>
    </p>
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

/* 入场动画：渐入 + 上移；系统开启「减少动态效果」时直接呈现终态 */
.auth-card--enter {
  animation: auth-card-enter 280ms ease-out both;
}

@keyframes auth-card-enter {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .auth-card--enter {
    animation: none;
  }
}

.auth-card__title {
  font-size: var(--mc-fs-heading);
  font-weight: 600;
  line-height: var(--mc-lh-tight);
  text-align: center;
  margin: 0 0 var(--mc-sp-6);
}

.auth-card__notice {
  text-align: center;
  font-size: var(--mc-fs-body);
  color: var(--td-warning-color);
  margin-bottom: var(--mc-sp-4);
}

/* 验证码行：输入框 + 发送按钮同行 */
.code-row {
  display: flex;
  gap: var(--mc-sp-2);
  width: 100%;
}

.code-row__btn {
  flex-shrink: 0;
  white-space: nowrap;
}

/* 表单项间距整体放宽一格，减轻表单的拥挤感（覆盖 TDesign 默认） */
:deep(.t-form__item) {
  margin-bottom: var(--mc-sp-5);
}

/* 校验错误文案与输入框拉开一点，避免贴脸 */
:deep(.t-input__extra) {
  margin-top: var(--mc-sp-2);
}

/* 密码可见性切换按钮（UiInput #suffix 内） */
.eye-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px; /* 触控热区：足量点击面积 */
  height: 28px;
  margin-right: calc(var(--mc-sp-1) * -1);
  font-size: 16px; /* preset-icons 图标随 font-size 缩放 */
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

/* 「首次部署」折叠区：安装令牌收纳于此，普通注册流程不可见 */
.adv {
  margin-bottom: var(--mc-sp-4);
}

.adv__toggle {
  display: inline-flex;
  align-items: center;
  gap: var(--mc-sp-1);
  padding: 0;
  border: none;
  background: transparent;
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
  cursor: pointer;
}

.adv__toggle:hover {
  color: var(--td-brand-color);
}

.adv__toggle:focus-visible {
  outline: 2px solid var(--td-brand-color);
  outline-offset: 2px;
  border-radius: var(--mc-radius-sm);
}

.adv__chevron {
  transition: transform var(--mc-motion-fast, 0.15s) ease;
}

.adv__chevron--open {
  transform: rotate(90deg);
}

.adv__hint {
  margin: var(--mc-sp-2) 0 0;
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
  color: var(--td-text-color-placeholder);
}

/* 协议声明：合规性要求，弱化呈现但不缺位 */
.auth-card__terms {
  margin: var(--mc-sp-3) 0 0;
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
  color: var(--td-text-color-placeholder);
  text-align: center;
}

@media (prefers-reduced-motion: reduce) {
  .adv__chevron {
    transition: none;
  }
}

.auth-card__footer {
  text-align: center;
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
  color: var(--td-text-color-secondary);
  margin-top: var(--mc-sp-5);
}
</style>
