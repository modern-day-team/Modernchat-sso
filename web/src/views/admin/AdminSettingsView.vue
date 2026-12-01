<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { useI18n } from 'vue-i18n'

import { settingsApi, type SiteSettings } from '@/api'
import UiButton from '@/components/ui/UiButton.vue'
import UiInput from '@/components/ui/UiInput.vue'
import UiInputNumber from '@/components/ui/UiInputNumber.vue'
import UiSwitch from '@/components/ui/UiSwitch.vue'
import { MessagePlugin } from '@/components/ui/feedback'
import { useDialogConfirm } from '@/composables/useDialogConfirm'
import { useAppI18n } from '@/i18n'
import SettingsGroup from './components/SettingsGroup.vue'

/**
 * 站点设置（/admin/settings）。
 *
 * - 分组/行布局（settings-group / setting-row）保留，与另外两个后台页同一套页骨架
 * - 加载失败：内联错误 + 重试，且**锁住保存**（对齐基准 AdminView.vue 的 settingsLoadFailed：
 *   没拿到服务端当前值时任一次保存都会用默认值覆盖线上配置）
 * - 校验失败：内联在对应字段下（不发 toast）
 * - 有未保存的更改时离开路由：走 useDialogConfirm 二次确认
 */
const { t } = useI18n()
const { te } = useAppI18n()
const { confirmed } = useDialogConfirm()

const form = reactive<SiteSettings>({
  allowRegister: true,
  requireEmailVerify: true,
  requireInviteCode: false,
  maintenanceMode: false,
  maintenanceMessage: '',
  loginMaxAttempts: 5,
  loginLockMinutes: 15,
})
const loading = ref(true)
const saving = ref(false)
const dirty = ref(false)
const loadError = ref('')
const saveError = ref('')
const fieldErrors = reactive({ attempts: '', minutes: '' })

/** 保存锁定条件：加载失败 / 仍在加载 / 没有未保存项 */
const saveLocked = computed(() => Boolean(loadError.value) || loading.value || !dirty.value)
const saveLabel = computed(() => (dirty.value ? t('settings.saveChanges') : t('settings.savedState')))

async function load() {
  loading.value = true
  loadError.value = ''
  saveError.value = ''
  try {
    Object.assign(form, await settingsApi.getAdmin())
    dirty.value = false
  } catch (e) {
    loadError.value = te(e)
  } finally {
    loading.value = false
  }
}

function set<K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) {
  form[key] = value
  dirty.value = true
  saveError.value = ''
}

/** 与后端 handler/settings.go 的校验口径一致：失败阈值 0 或 2-20，锁定时长 1-1440。 */
function validate(): boolean {
  fieldErrors.attempts =
    form.loginMaxAttempts !== 0 && (form.loginMaxAttempts < 2 || form.loginMaxAttempts > 20)
      ? t('settings.invalidAttempts')
      : ''
  fieldErrors.minutes =
    form.loginLockMinutes < 1 || form.loginLockMinutes > 1440 ? t('settings.invalidMinutes') : ''
  return !fieldErrors.attempts && !fieldErrors.minutes
}

async function save() {
  if (saving.value || saveLocked.value) return
  if (!validate()) return
  saving.value = true
  saveError.value = ''
  try {
    Object.assign(form, await settingsApi.update({ ...form }))
    dirty.value = false
    MessagePlugin.success(t('settings.saved'))
  } catch (e) {
    saveError.value = te(e)
  } finally {
    saving.value = false
  }
}

// 离开未保存表单：先确认，取消则留在本页
onBeforeRouteLeave(async () => {
  if (!dirty.value) return true
  return confirmed({
    header: t('settings.leaveTitle'),
    body: t('settings.leaveBody'),
    danger: true,
    confirmText: t('settings.leaveConfirm'),
    onConfirm: () => undefined,
  })
})

onMounted(() => {
  void load()
})
</script>

<template>
  <div class="settings-view">
    <header class="mc-page-head">
      <div>
        <h2 class="mc-page-head__title">{{ t('settings.title') }}</h2>
        <p class="mc-page-head__desc">{{ t('settings.subtitle') }}</p>
      </div>
    </header>

    <!-- Loading -->
    <div v-if="loading" class="settings-loading" role="status" :aria-label="t('common.loading')">
      <div v-for="n in 3" :key="n" class="settings-skeleton" />
    </div>

    <!-- Load failed: inline error + retry; saving is locked -->
    <div v-else-if="loadError" class="settings-error" role="alert">
      <p>{{ loadError }}</p>
      <p class="settings-error__hint">{{ t('settings.loadFailed') }}</p>
      <UiButton variant="outline" size="small" @click="load">{{ t('common.retry') }}</UiButton>
    </div>

    <section v-else class="settings-body mc-panel">
      <SettingsGroup
        icon="i-lucide-user-plus"
        :title="t('settings.groupRegister')"
        :description="t('settings.groupRegisterDesc')"
      >
        <div class="setting-row">
          <div class="setting-row__info">
            <h4>{{ t('settings.allowRegister') }}</h4>
            <p>{{ t('settings.allowRegisterHint') }}</p>
          </div>
          <UiSwitch :value="form.allowRegister" @change="(v: boolean) => set('allowRegister', v)" />
        </div>
        <div class="setting-row">
          <div class="setting-row__info">
            <h4>{{ t('settings.requireInviteCode') }}</h4>
            <p>{{ t('settings.requireInviteCodeHint') }}</p>
          </div>
          <UiSwitch :value="form.requireInviteCode" @change="(v: boolean) => set('requireInviteCode', v)" />
        </div>
        <div class="setting-row">
          <div class="setting-row__info">
            <h4>{{ t('settings.requireEmailVerify') }}</h4>
            <p>{{ t('settings.requireEmailVerifyHint') }}</p>
          </div>
          <UiSwitch :value="form.requireEmailVerify" @change="(v: boolean) => set('requireEmailVerify', v)" />
        </div>
      </SettingsGroup>

      <SettingsGroup
        icon="i-lucide-triangle-alert"
        tone="warning"
        :title="t('settings.groupMaintenance')"
        :description="t('settings.groupMaintenanceDesc')"
      >
        <div class="setting-row">
          <div class="setting-row__info">
            <h4>{{ t('settings.maintenanceMode') }}</h4>
            <p>{{ t('settings.maintenanceModeHint') }}</p>
          </div>
          <UiSwitch :value="form.maintenanceMode" @change="(v: boolean) => set('maintenanceMode', v)" />
        </div>
        <div v-if="form.maintenanceMode" class="settings-warning" role="status">
          <i class="i-lucide-triangle-alert" aria-hidden="true" />
          <span>{{ t('settings.maintenanceWarning') }}</span>
        </div>
        <div class="setting-field">
          <label class="field-label" for="maintenance-message">{{ t('settings.maintenanceMessage') }}</label>
          <UiInput
            id="maintenance-message"
            :model-value="form.maintenanceMessage"
            :placeholder="t('settings.maintenanceMessagePlaceholder')"
            :maxlength="200"
            @update:model-value="(v: string) => set('maintenanceMessage', v)"
          />
          <p class="setting-field__hint">{{ t('settings.maintenanceMessageHint') }}</p>
        </div>
      </SettingsGroup>

      <SettingsGroup
        icon="i-lucide-lock"
        :title="t('settings.groupSecurity')"
        :description="t('settings.groupSecurityDesc')"
      >
        <div class="setting-field setting-field--inline">
          <div class="setting-field__text">
            <label class="field-label" for="login-attempts">{{ t('settings.loginMaxAttempts') }}</label>
            <p class="setting-field__hint">{{ t('settings.loginMaxAttemptsHint') }}</p>
          </div>
          <UiInputNumber
            :model-value="form.loginMaxAttempts"
            :min="0"
            :max="20"
            class="setting-field__number"
            @update:model-value="(v: number) => set('loginMaxAttempts', v)"
          />
        </div>
        <p v-if="fieldErrors.attempts" class="setting-field__error" role="alert">{{ fieldErrors.attempts }}</p>

        <div class="setting-field setting-field--inline">
          <div class="setting-field__text">
            <label class="field-label" for="login-minutes">{{ t('settings.loginLockMinutes') }}</label>
            <p class="setting-field__hint">{{ t('settings.loginLockMinutesHint') }}</p>
          </div>
          <UiInputNumber
            :model-value="form.loginLockMinutes"
            :min="1"
            :max="1440"
            class="setting-field__number"
            @update:model-value="(v: number) => set('loginLockMinutes', v)"
          />
        </div>
        <p v-if="fieldErrors.minutes" class="setting-field__error" role="alert">{{ fieldErrors.minutes }}</p>
      </SettingsGroup>

      <p v-if="saveError" class="settings-error-inline" role="alert">
        {{ t('settings.saveFailed') }} {{ saveError }}
      </p>

      <div class="settings-actions">
        <span class="settings-actions__status" :class="{ 'is-dirty': dirty }">
          <span class="settings-actions__dot" aria-hidden="true" />
          {{ saveLabel }}
        </span>
        <UiButton theme="primary" :loading="saving" :disabled="saveLocked" @click="save">
          {{ t('settings.save') }}
        </UiButton>
      </div>
    </section>
  </div>
</template>

<style scoped>
@import '@/assets/admin-settings.css';
</style>
