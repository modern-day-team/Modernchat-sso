<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { MessagePlugin } from 'tdesign-vue-next'

import { updateApi, type UpdateCheck, type UpdateStatus } from '@/api'
import { ApiError } from '@/api/client'
import UiButton from '@/components/ui/UiButton.vue'
import UiDialog from '@/components/ui/UiDialog.vue'
import UiTag from '@/components/ui/UiTag.vue'

/**
 * 后台·在线更新：状态快照（版本/commit/日志）+ 检查更新 + 发起更新（二次确认）。
 * 三态：available=false（未启用/不支持）、busy（进行中，轮询快照）、常态。
 */
const { t } = useI18n()

const status = ref<UpdateStatus | null>(null)
const loading = ref(true)
const loadError = ref('')
const checking = ref(false)
const checkResult = ref<UpdateCheck | null>(null)
const checkError = ref('')
const confirmVisible = ref(false)
const starting = ref(false)
let pollTimer: ReturnType<typeof setInterval> | undefined

const updatable = computed(() => status.value?.available === true)
const busy = computed(() => status.value?.busy === true)

/** 拉取状态快照；busy 时自动轮询（3s），拿到非 busy 快照即停 */
async function load() {
  loadError.value = ''
  try {
    status.value = await updateApi.status()
    schedulePoll()
  } catch (e: unknown) {
    loadError.value = e instanceof ApiError ? e.message : t('auth.failed')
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
  } catch (e: unknown) {
    checkError.value = e instanceof ApiError ? e.message : t('auth.failed')
  } finally {
    checking.value = false
  }
}

async function startUpdate() {
  starting.value = true
  try {
    status.value = await updateApi.start()
    checkResult.value = null
    MessagePlugin.success(t('admin.update.started'))
    schedulePoll()
  } catch (e: unknown) {
    MessagePlugin.error(e instanceof ApiError ? e.message : t('auth.failed'))
  } finally {
    starting.value = false
    confirmVisible.value = false
  }
}

onMounted(() => void load())
onBeforeUnmount(stopPoll)
</script>

<template>
  <section class="update-page mc-page mc-page--compact">
    <header class="mc-page-head">
      <div>
        <h1 class="mc-page-head__title">{{ t('admin.update.title') }}</h1>
        <p class="mc-page-head__desc">{{ t('admin.update.subtitle') }}</p>
      </div>
    </header>

    <!-- 页面级错误态 -->
    <div v-if="loadError" class="update-page__error" role="alert">
      <p>{{ loadError }}</p>
      <UiButton variant="outline" size="small" @click="() => void load()">{{ t('common.retry') }}</UiButton>
    </div>

    <!-- 加载态 -->
    <p v-else-if="loading" class="update-page__loading">{{ t('common.loading') }}</p>

    <template v-else-if="status">
      <!-- 未启用/不支持 -->
      <div v-if="!updatable" class="update-page__notice" role="status">
        <p>{{ t('admin.update.unavailable') }}</p>
        <p class="update-page__version">{{ t('admin.update.currentVersion') }}：{{ status.version || t('admin.update.unknown') }}</p>
      </div>

      <template v-else>
        <!-- 版本卡 -->
        <div class="update-page__card">
          <div class="update-page__row">
            <span class="update-page__label">{{ t('admin.update.currentVersion') }}</span>
            <span class="update-page__value">{{ status.version || t('admin.update.unknown') }}</span>
            <UiTag v-if="busy" theme="warning">{{ t('admin.update.running') }}</UiTag>
          </div>
          <div class="update-page__row">
            <span class="update-page__label">{{ t('admin.update.commit') }}</span>
            <span class="update-page__value">{{ status.commit || t('admin.update.unknown') }}</span>
          </div>
          <div class="update-page__row">
            <span class="update-page__label">{{ t('admin.update.repo') }}</span>
            <span class="update-page__value">{{ status.repo || t('admin.update.unknown') }}</span>
          </div>
          <div class="update-page__actions">
            <UiButton variant="outline" :loading="checking" :disabled="busy" @click="() => void runCheck()">
              {{ t('admin.update.check') }}
            </UiButton>
            <UiButton theme="primary" :disabled="busy" @click="confirmVisible = true">
              {{ t('admin.update.start') }}
            </UiButton>
          </div>
        </div>

        <!-- 检查结果 -->
        <div v-if="checkResult" class="update-page__card" role="status">
          <p v-if="checkResult.upToDate" class="update-page__uptodate">{{ t('admin.update.upToDate', { v: checkResult.local }) }}</p>
          <template v-else>
            <p class="update-page__newver">
              {{ t('admin.update.newVersion', { local: checkResult.local, remote: checkResult.remoteTag }) }}
            </p>
            <p v-if="checkResult.remoteMsg" class="update-page__release">{{ checkResult.remoteMsg }}</p>
            <pre v-if="checkResult.remoteNotes" class="update-page__notes">{{ checkResult.remoteNotes }}</pre>
          </template>
        </div>
        <div v-else-if="checkError" class="update-page__error" role="alert">
          <p>{{ checkError }}</p>
          <UiButton variant="outline" size="small" :disabled="busy" @click="() => void runCheck()">{{ t('common.retry') }}</UiButton>
        </div>

        <!-- 更新日志（空态明确） -->
        <div class="update-page__card">
          <h2 class="update-page__subtitle">{{ t('admin.update.logTitle') }}</h2>
          <p v-if="!status.lines?.length" class="update-page__empty">{{ t('admin.update.logEmpty') }}</p>
          <pre v-else class="update-page__log">{{ status.lines.join('\n') }}</pre>
          <p v-if="status.error" class="update-page__phase-error" role="alert">{{ status.error }}</p>
        </div>
      </template>
    </template>

    <!-- 发起更新：危险操作二次确认 -->
    <UiDialog
      :visible="confirmVisible"
      :header="t('admin.update.confirmTitle')"
      :confirm-btn="{ content: t('admin.update.confirmStart'), theme: 'primary' }"
      :confirm-btn-loading="starting"
      @update:visible="confirmVisible = $event"
      @confirm="() => void startUpdate()"
    >
      <p>{{ t('admin.update.confirmBody') }}</p>
    </UiDialog>
  </section>
</template>

<style scoped>
.update-page__card {
  background: var(--td-bg-color-container);
  border: 1px solid var(--mc-hairline);
  border-radius: var(--mc-radius-md);
  padding: var(--mc-sp-4) var(--mc-sp-5);
  margin-bottom: var(--mc-sp-4);
}

.update-page__row {
  display: flex;
  align-items: center;
  gap: var(--mc-sp-3);
  padding-block: var(--mc-sp-2);
}

.update-page__label {
  width: 96px;
  flex-shrink: 0;
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
}

.update-page__value {
  font-size: var(--mc-fs-body);
  color: var(--td-text-color-primary);
  word-break: break-all;
}

.update-page__actions {
  display: flex;
  gap: var(--mc-sp-2);
  margin-top: var(--mc-sp-4);
}

.update-page__subtitle {
  font-size: var(--mc-fs-emphasis);
  font-weight: 600;
  margin: 0 0 var(--mc-sp-3);
}

.update-page__empty {
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-placeholder);
  margin: 0;
}

.update-page__log {
  margin: 0;
  padding: var(--mc-sp-3);
  background: var(--td-bg-color-page);
  border-radius: var(--mc-radius-sm);
  font-size: 12px;
  line-height: 1.6;
  color: var(--td-text-color-secondary);
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 320px;
  overflow: auto;
}

.update-page__notice,
.update-page__error {
  background: var(--td-bg-color-container);
  border: 1px solid var(--mc-hairline);
  border-radius: var(--mc-radius-lg);
  padding: var(--mc-sp-5);
}

.update-page__error {
  border-color: var(--td-error-color);
}

.update-page__error p {
  margin: 0 0 var(--mc-sp-3);
  color: var(--td-error-color);
  font-size: var(--mc-fs-body);
}

.update-page__phase-error {
  margin: var(--mc-sp-3) 0 0;
  color: var(--td-error-color);
  font-size: var(--mc-fs-sm);
}

.update-page__uptodate {
  margin: 0;
  color: var(--td-success-color);
  font-size: var(--mc-fs-body);
}

.update-page__newver {
  margin: 0 0 var(--mc-sp-2);
  color: var(--td-warning-color);
  font-size: var(--mc-fs-body);
}

.update-page__release {
  margin: 0 0 var(--mc-sp-2);
  font-size: var(--mc-fs-sm);
  color: var(--td-text-color-secondary);
}

.update-page__notes {
  margin: 0;
  padding: var(--mc-sp-3);
  background: var(--td-bg-color-page);
  border-radius: var(--mc-radius-sm);
  font-size: 12px;
  color: var(--td-text-color-secondary);
  white-space: pre-wrap;
  max-height: 200px;
  overflow: auto;
}
</style>
