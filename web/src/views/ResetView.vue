<script setup lang="ts">
import { useRoute } from 'vue-router'

import ForgotView from './ForgotView.vue'

/**
 * /reset：邮件链接回跳入口（?token=…）。
 * 与 /forgot 共用 ForgotView 的两步流程——首页直接落在第 2 步（令牌 + 新密码），
 * 令牌从查询串带入；没有复制表单，也没有单独的外壳。
 */
const route = useRoute()
const token = typeof route.query.token === 'string' ? route.query.token : ''
</script>

<template>
  <ForgotView initial-step="token" :initial-token="token" />
</template>