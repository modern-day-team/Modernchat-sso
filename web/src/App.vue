<script setup lang="ts">
/**
 * 应用壳层：全局挂载点 + 路由出口，不对任何页面做布局。
 *
 * - 认证四页（/login /register /forgot /reset）在页面内用 layout/AuthLayout.vue 包自己；
 * - 门户与后台路由由 layout/AppShell.vue + layout/AdminLayout.vue 嵌套渲染（见 router/index.ts）；
 * - UiMessageHost / UiDialogHost：feedback.ts 的 toast 与确认框渲染点（全站唯一一次）。
 */
import UiDialogHost from '@/components/ui/UiDialogHost.vue'
import UiMessageHost from '@/components/ui/UiMessageHost.vue'
</script>

<template>
  <router-view />
  <UiMessageHost />
  <UiDialogHost />
</template>