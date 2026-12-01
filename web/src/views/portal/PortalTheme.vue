<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { MessagePlugin } from '@/components/ui/feedback'
import UiButton from '@/components/ui/UiButton.vue'
import UiSwitch from '@/components/ui/UiSwitch.vue'
import { setLang, type Lang } from '@/i18n'
import { useTheme } from '@/composables/useTheme'

/**
 * 门户偏好：外观（亮/暗）与界面语言。
 * 保存后提示一次（语言/主题属即时生效的偏好，toast 与「立即看到变化」不冲突）。
 */
const { t, locale } = useI18n()
const { mode, setTheme } = useTheme()

const dark = computed({
  get: () => mode.value === 'dark',
  set: (v: boolean) => setTheme(v ? 'dark' : 'light'),
})

const langLabel = computed(() => (locale.value === 'en-US' ? 'English' : '中文'))

function toggleLang() {
  setLang((locale.value as Lang) === 'zh-CN' ? 'en-US' : 'zh-CN')
  MessagePlugin.info(t('home.savedPrefs'))
}
</script>

<template>
  <section class="mc-panel theme">
    <h2 class="mc-panel__title">{{ t('home.preferences') }}</h2>

    <div class="theme__row">
      <span class="theme__label" id="pref-dark-label">{{ t('home.darkMode') }}</span>
      <!-- UiSwitch has role=switch + aria-checked; named via aria-labelledby -->
      <UiSwitch :value="dark" aria-labelledby="pref-dark-label" @change="(v: boolean) => (dark = v)" />
    </div>

    <div class="theme__row">
      <span class="theme__label">{{ t('home.language') }}</span>
      <UiButton variant="outline" size="small" @click="toggleLang">{{ langLabel }}</UiButton>
    </div>
  </section>
</template>

<style scoped>
.theme {
  display: flex;
  flex-direction: column;
  gap: var(--mc-sp-2);
}

.theme__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mc-sp-3);
  min-height: 36px;
}

.theme__label {
  font-size: var(--mc-fs-body);
}
</style>