<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { updateApi, type UpdateCheck, type UpdateStatus } from '@/api'
import UiButton from '@/components/ui/UiButton.vue'
import UiTag from '@/components/ui/UiTag.vue'
import { MessagePlugin } from '@/components/ui/feedback'
import { useDialogConfirm } from '@/composables/useDialogConfirm'
import { useAppI18n } from '@/i18n'

/**
 * 在线更新（/admin/update）：状态快照 + 检查更新 + 发起更新。
 *
 * 三种状态：available=false（不支持/未启用）、busy（进行中，3s 轮询快照）、常态。
 * - 发起更新是危险操作：走 useDialogConfirm 二次确认；确认按钮在请求期间保持 loading，
 *   失败不闪退（错误内联在版本卡下方）
 * - 日志块用 --mc-font-mono（真实日志才用等宽）；版本号/commit 用正文 tabular-nums
 * - 页面级错误态：内联 + 重试
 */
const { t } = useI18n()
const { te } = useAppI18n()
const { confirmed } = useDialogConfirm()

const status = ref<UpdateStatus | null>(null)
const loading = ref(true)
const loadError = ref('')
const checking = ref(false)
const checkResult = ref<UpdateCheck | null>(null)
const checkError = ref('')
const startError = ref('')
let pollTimer: ReturnType<typeof setInterval> | undefined

const updatable = computed(() => status.value?.available === true)
const busy = computed(() => status.value?.busy === true)

/** 拉取状态快照；busy 时自动轮询（3s），拿到非 busy 快照即停 */
async function load() {
  loadError.value = ''
  try {
    status.value = await updateApi.status()
    schedulePoll()
  } catch (e) {
    loadError.value = te(e)
    stopPoll()
  } finally {
    loading.value = false
  }
}

function schedulePoll() {
  stopPoll()
  if (status.value?.busy) {
    pollTimer = setInterval(() => void load(), 3000)
  }
}

function stopPoll() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = undefined
  }
}

async function runCheck() {
  checking.value = true
  checkError.value = ''
  checkResult.value = null
  try {
    checkResult.value = await updateApi.check()
  } catch (e) {
    checkError.value = te(e)
  } finally {
    checking.value = false
  }
}

async function startUpdate() {
  startError.value = ''
  let failed = ''
  const ok = await confirmed({
    header: t('admin.update.confirmTitle'),
    body: t('admin.update.confirmBody'),
    danger: true,
    confirmText: t('admin.update.confirmStart'),
    onConfirm: async () => {
      // 成功：拿到 202 快照后立即切换到「进行中」并开始轮询；
      // 失败时抛出，useDialogConfirm 保留确认框不闪退
      try {
        status.value = await updateApi.start()
        checkResult.value = null
        schedulePoll()
      } catch (e) {
        failed = te(e)
        throw e
      }
    },
  })
  if (!ok) {
    if (failed) startError.value = failed
    return
  }
  MessagePlugin.success(t('admin.update.started'))
}

onMounted(() => void load())
onBeforeUnmount(stopPoll)
</script>

<template>
  <div class="update-view">
    <header class="mc-page-head">
      <div>
        <h2 class="mc-page-head__title">{{ t('admin.update.title') }}</h2>
        <p class="mc-page-head__desc">{{ t('admin.update.subtitle') }}</p>
      </div>
    </header>

    <!-- Page-level error: inline + retry -->
    <div v-if="loadError" class="update-view__error" role="alert">
      <p>{{ loadError }}</p>
      <UiButton variant="outline" size="small" @click="load">{{ t('common.retry') }}</UiButton>
    </div>

    <div v-else-if="loading" class="update-view__loading" role="status">
      <span class="update-view__skeleton" aria-hidden="true" />
      <span class="sr-only">{{ t('common.loading') }}</span>
    </div>

    <template v-else-if="status">
      <div v-if="!updatable" class="mc-panel" role="status">
        <p class="update-view__muted">{{ t('admin.update.unavailable') }}</p>
        <p class="update-view__row">
          <span class="update-view__label">{{ t('admin.update.currentVersion') }}</span>
          <span class="update-view__value update-view__num">{{ status.version || t('admin.update.unknown') }}</span>
        </p>
      </div>

      <template v-else>
        <section class="mc-panel update-view__card">
          <div class="update-view__row">
            <span class="update-view__label">{{ t('admin.update.currentVersion') }}</span>
            <span class="update-view__value update-view__num">{{ status.version || t('admin.update.unknown') }}</span>
            <UiTag v-if="busy" theme="warning">{{ t('admin.update.running') }}</UiTag>
          </div>
          <div class="update-view__row">
            <span class="update-view__label">{{ t('admin.update.commit') }}</span>
            <span class="update-view__value update-view__num">{{ status.commit || t('admin.update.unknown') }}</span>
          </div>
          <div class="update-view__row">
            <span class="update-view__label">{{ t('admin.update.repo') }}</span>
            <span class="update-view__value">{{ status.repo || t('admin.update.unknown') }}</span>
          </div>
          <div v-if="busy && status.phase" class="update-view__row">
            <span class="update-view__label">{{ t('admin.update.phase') }}</span>
            <span class="update-view__value">{{ status.phase }}</span>
          </div>

          <p v-if="startError" class="update-view__error-inline" role="alert">{{ startError }}</p>

          <div class="update-view__actions">
            <UiButton variant="outline" :loading="checking" :disabled="busy" @click="runCheck">
              {{ t('admin.update.check') }}
            </UiButton>
            <UiButton theme="primary" :disabled="busy" @click="startUpdate">
              {{ t('admin.update.start') }}
            </UiButton>
          </div>
        </section>

        <section v-if="checkResult" class="mc-panel" role="status">
          <p v-if="checkResult.upToDate" class="update-view__uptodate">
            {{ t('admin.update.upToDate', { v: checkResult.local }) }}
          </p>
          <template v-else>
            <p class="update-view__newver">
              {{ t('admin.update.newVersion', { local: checkResult.local, remote: checkResult.remoteTag }) }}
            </p>
            <p v-if="checkResult.remoteMsg" class="update-view__muted">{{ checkResult.remoteMsg }}</p>
            <pre v-if="checkResult.remoteNotes" class="update-view__notes font-mono">{{ checkResult.remoteNotes }}</pre>
          </template>
        </section>
        <div v-else-if="checkError" class="update-view__error" role="alert">
          <p>{{ checkError }}</p>
          <UiButton variant="outline" size="small" :disabled="busy" @click="runCheck">{{ t('common.retry') }}</UiButton>
        </div>

        <section class="mc-panel update-view__card">
          <h3 class="mc-panel__title update-view__log-title">{{ t('admin.update.logTitle') }}</h3>
          <p v-if="!status.lines?.length" class="update-view__muted">{{ t('admin.update.logEmpty') }}</p>
          <pre v-else class="update-view__log font-mono">{{ status.lines.join('\n') }}</pre>
          <p v-if="status.error" class="update-view__error-inline" role="alert">{{ status.error }}</p>
        </section>
      </template>
    </template>
  </div>
</template>

<style scoped>
.update-view {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-4);
  max-width: var(--mc-container-compact);
}

.update-view__card {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-1);
}

.update-view__row {
  display: flex;
  align-items: center;
  gap: var(--mc-sp-3);
  margin: 0;
  padding-block: var(--mc-sp-1);
}

.update-view__label {
  width: 96px;
  flex-shrink: 0;
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
}

.update-view__value {
  font-size: var(--mc-fs-body);
  color: var(--td-text-color-primary);
  overflow-wrap: anywhere;
}

/* Version / commit: body numerals with tabular-nums, not monospace */
.update-view__num {
  font-variant-numeric: tabular-nums;
}

.update-view__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--mc-sp-2);
  margin-top: var(--mc-sp-3);
}

.update-view__log-title {
  margin-bottom: var(--mc-sp-2);
}

/* Log: monospace only for real log output */
.update-view__log {
  margin: 0;
  padding: var(--mc-sp-3);
  max-height: 320px;
  overflow: auto;
  border-radius: var(--mc-radius-sm);
  background: var(--td-bg-color-secondarycontainer);
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
  color: var(--td-text-color-secondary);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.update-view__notes {
  margin: 0;
  padding: var(--mc-sp-3);
  max-height: 200px;
  overflow: auto;
  border-radius: var(--mc-radius-sm);
  background: var(--td-bg-color-secondarycontainer);
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
  white-space: pre-wrap;
}

.update-view__muted {
  margin: 0;
  font-size: var(--mc-fs-sm);
  line-height: var(--mc-lh-normal);
  color: var(--td-text-color-secondary);
}

.update-view__uptodate {
  margin: 0;
  color: var(--td-success-color);
  font-size: var(--mc-fs-body);
}

.update-view__newver {
  margin: 0 0 var(--mc-sp-2);
  color: var(--td-warning-color);
  font-size: var(--mc-fs-body);
}

.update-view__error {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--mc-sp-2);
  padding: var(--mc-sp-4);
  border-radius: var(--mc-radius-lg);
  background: var(--td-bg-color-container);
  border: 1px solid var(--mc-hairline);
}

.update-view__error p {
  margin: 0;
  color: var(--td-error-color);
  font-size: var(--mc-fs-body);
}

.update-view__error-inline {
  margin: var(--mc-sp-2) 0 0;
  padding: var(--mc-sp-2) var(--mc-sp-3);
  border-radius: var(--mc-radius-md);
  background: color-mix(in srgb, var(--td-error-color) 12%, transparent);
  color: var(--td-error-color);
  font-size: var(--mc-fs-sm);
}

.update-view__skeleton {
  height: 120px;
  border-radius: var(--mc-radius-lg);
  background: var(--td-bg-color-secondarycontainer);
  animation: update-pulse var(--mc-dur-pulse) var(--mc-ease-in-out) infinite;
}

@keyframes update-pulse {
  50% {
    opacity: 0.55;
  }
}

@media (prefers-reduced-motion: reduce) {
  .update-view__skeleton {
    animation: none;
  }
}
</style>