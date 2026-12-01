<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'

import RegisterForm from '@/components/auth/RegisterForm.vue'
import AuthLayout from '@/layout/AuthLayout.vue'

/** 注册页：外壳（AuthLayout）+ 表单卡片（RegisterForm）。成功后回门户（已自动登录）。 */
const { t } = useI18n()
const router = useRouter()

function onSuccess() {
  void router.push('/')
}
</script>

<template>
  <AuthLayout :title="t('auth.registerTitle')" :subtitle="t('auth.registerSubtitle')">
    <RegisterForm @success="onSuccess" />
    <div class="auth-links">
      <router-link to="/login">{{ t('auth.toLogin') }}</router-link>
    </div>
  </AuthLayout>
</template>