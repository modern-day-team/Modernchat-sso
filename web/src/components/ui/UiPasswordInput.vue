<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

import UiButton from './UiButton.vue'
import UiInput from './UiInput.vue'

/**
 * 密码输入框 = UiInput + 「显示/隐藏」切换按钮（收敛原来三处各写一份的眼睛图标）。
 *
 * 基准 UiInput 与本仓逐字节同源，只提供 `#prefix-icon` 插槽，没有尾插槽；
 * 所以切换按钮不放进 UiInput，而是绝对定位在它右内侧（UiInput 右侧留出的 padding-right），
 * 这样既不改同源组件，也不会把 <button> 嵌进输入框的父节点里制造嵌套语义。
 *
 * - 图标用 preset-icons 的 i-lucide-eye / i-lucide-eye-off，颜色继承文字色
 * - 按钮 44×44 命中区（准则 4：触控目标 ≥44px），视觉上是安静的文字按钮
 * - 必有 aria-label（显示/隐藏文字）、title 与 aria-pressed
 * - 清空按钮仍由 UiInput 的 clearable 提供（位置在切换按钮左边）
 */
withDefaults(
  defineProps<{
    modelValue?: string
    id?: string
    placeholder?: string
    invalid?: boolean
    maxlength?: number
    /** 测试/读屏用的字段名（如 password / confirm） */
    ariaLabel?: string
  }>(),
  { modelValue: '', invalid: false },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  enter: []
}>()

const { t } = useI18n()
const visible = ref(false)
</script>

<template>
  <div class="ui-pwd">
    <UiInput
      :id="id"
      :model-value="modelValue"
      :placeholder="placeholder"
      :invalid="invalid"
      :maxlength="maxlength"
      :aria-label="ariaLabel"
      :type="visible ? 'text' : 'password'"
      clearable
      size="large"
      class="ui-pwd__input"
      @update:model-value="(v: string) => emit('update:modelValue', v)"
      @enter="emit('enter')"
    />
    <UiButton
      variant="text"
      shape="square"
      size="large"
      class="ui-pwd__toggle"
      :aria-label="visible ? t('auth.hidePwd') : t('auth.showPwd')"
      :title="visible ? t('auth.hidePwd') : t('auth.showPwd')"
      :aria-pressed="visible"
      @click="visible = !visible"
    >
      <template #icon>
        <i :class="visible ? 'i-lucide-eye' : 'i-lucide-eye-off'" aria-hidden="true" />
      </template>
    </UiButton>
  </div>
</template>

<style scoped>
.ui-pwd {
  position: relative;
}

/* Room for the reveal and clear buttons on the right (44 + 8) */
.ui-pwd__input {
  padding-right: calc(var(--mc-sp-8) + var(--mc-sp-4));
}

.ui-pwd__toggle {
  position: absolute;
  top: 50%;
  right: 0;
  transform: translateY(-50%);
  color: var(--td-text-color-secondary);
}
</style>