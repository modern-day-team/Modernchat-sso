<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { setLang, type Lang } from '@/i18n'
import UiButton from '@/components/ui/UiButton.vue'
import UiTooltip from '@/components/ui/UiTooltip.vue'
import { useTheme } from '@/composables/useTheme'

/**
 * 认证页的快捷外观开关（语言 / 明暗），对齐基准 common/QuickPrefs.vue:44-66：
 * - 图标按钮：UiButton variant=text shape=square + #icon 插槽
 * - 必须有 aria-label 与 title（准则 4）
 * - 外面包一层 UiTooltip，悬停/聚焦时给出当前值
 *
 * 与基准的差别只在本仓没有 prefs store：主题走 useTheme（mc_prefs 同键），
 * 语言走 i18n 的 setLang；基准的「登录页背景色/特效」本仓没有该能力，不虚构。
 */
const { t, locale } = useI18n()
const { mode, setTheme } = useTheme()

const themeLabel = computed(() => (mode.value === 'dark' ? t('prefs.themeDark') : t('prefs.themeLight')))
const langLabel = computed(() => (locale.value === 'en-US' ? 'English' : '中文'))
const langTitle = computed(() => `${t('prefs.language')}：${langLabel.value}`)

function toggleLang() {
  setLang((locale.value as Lang) === 'zh-CN' ? 'en-US' : 'zh-CN')
}

function toggleTheme() {
  setTheme(mode.value === 'dark' ? 'light' : 'dark')
}
</script>

<template>
  <div class="quick-prefs">
    <UiTooltip :content="langTitle">
      <UiButton variant="text" shape="square" :aria-label="langTitle" :title="langTitle" @click="toggleLang">
        <template #icon><i class="i-lucide-languages" aria-hidden="true" /></template>
      </UiButton>
    </UiTooltip>

    <UiTooltip :content="`${t('prefs.theme')}：${themeLabel}`">
      <UiButton
        variant="text"
        shape="square"
        :aria-label="`${t('prefs.theme')}：${themeLabel}`"
        :title="`${t('prefs.theme')}：${themeLabel}`"
        @click="toggleTheme"
      >
        <template #icon>
          <i :class="mode === 'dark' ? 'i-lucide-moon' : 'i-lucide-sun'" aria-hidden="true" />
        </template>
      </UiButton>
    </UiTooltip>
  </div>
</template>

<style scoped>
.quick-prefs {
  display: flex;
  align-items: center;
  gap: var(--mc-sp-1);
  color: var(--td-text-color-secondary);
}
</style>