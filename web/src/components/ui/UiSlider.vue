<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'

/** 滑块（原生 range + 定制轨道，替代 TDesign Slider） */
const props = withDefaults(
  defineProps<{
    modelValue?: number
    min?: number
    max?: number
    step?: number
    disabled?: boolean
  }>(),
  { modelValue: 0, min: 0, max: 100, step: 1, disabled: false },
)

const emit = defineEmits<{
  'update:modelValue': [value: number]
  change: [value: number]
}>()

const percent = computed(() => {
  const span = props.max - props.min
  if (span <= 0) return 0
  return Math.min(100, Math.max(0, ((props.modelValue - props.min) / span) * 100))
})

function onInput(e: Event) {
  const v = Number((e.target as HTMLInputElement).value)
  emit('update:modelValue', v)
  emit('change', v)
}

// 拖动中放大滑钮、松手回弹：Apple 的控件在「被握住」时一定有反馈，
// 否则拖起来像在推一块没有质感的东西。
const dragging = ref(false)
const released = ref(false)
let releaseTimer: ReturnType<typeof setTimeout> | undefined

function onDown() {
  dragging.value = true
  released.value = false
  clearTimeout(releaseTimer)
}

function onUp() {
  if (!dragging.value) return
  dragging.value = false
  released.value = true
  releaseTimer = setTimeout(() => {
    released.value = false
  }, 240)
}

onBeforeUnmount(() => clearTimeout(releaseTimer))
</script>

<template>
  <input
    type="range"
    class="ui-slider"
    :class="{ 'is-dragging': dragging, 'is-released': released }"
    :min="min"
    :max="max"
    :step="step"
    :value="modelValue"
    :disabled="disabled"
    :style="{ '--ui-slider-percent': `${percent}%` }"
    @input="onInput"
    @pointerdown="onDown"
    @pointerup="onUp"
    @pointercancel="onUp"
    @blur="onUp"
  />
</template>

<style scoped>
.ui-slider {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 18px;
  background: transparent;
  cursor: pointer;
}

.ui-slider:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

/* Filled range: brand. Rest: hairline, falling back from TDesign component border to
   --mc-app-pattern (main.css theme token, same values as baseline, both themes). */
.ui-slider::-webkit-slider-runnable-track {
  height: 4px;
  border-radius: 2px;
  background: linear-gradient(
    to right,
    var(--td-brand-color) 0%,
    var(--td-brand-color) var(--ui-slider-percent),
    var(--td-component-border, var(--mc-app-pattern)) var(--ui-slider-percent),
    var(--td-component-border, var(--mc-app-pattern)) 100%
  );
}

.ui-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  /* 16px: 14px looks thin on an 800px track and is hard to grab */
  width: 16px;
  height: 16px;
  margin-top: -6px; /* (16 - track 4) / 2 */
  border-radius: 50%;
  background: var(--td-bg-color-container);
  border: 2px solid var(--td-brand-color);
  box-shadow: var(--mc-elev-1);
  transition: transform var(--mc-dur-instant) var(--mc-ease-out);
}

.ui-slider:hover::-webkit-slider-thumb {
  transform: scale(1.1);
}

/* Dragging: thumb grows, track 4->6px (a 1px change is barely visible). */
.ui-slider.is-dragging::-webkit-slider-thumb {
  transform: scale(1.2);
  /* Track is 6px while dragging, so recentre the thumb or it sits 1px high */
  margin-top: -5px;
}

.ui-slider.is-dragging::-webkit-slider-runnable-track {
  height: 6px;
}

/* Release: spring back with a slight overshoot */
.ui-slider.is-released::-webkit-slider-thumb {
  animation: mc-thumb-release var(--mc-dur-base) var(--mc-ease-spring);
}

@keyframes mc-thumb-release {
  from {
    transform: scale(1.18);
  }
  to {
    transform: scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-slider.is-released::-webkit-slider-thumb {
    animation: none;
  }
  .ui-slider.is-dragging::-webkit-slider-thumb {
    transform: none;
  }
}

.ui-slider:focus-visible {
  /* Focusable; default outline replaced by a brand ring on the thumb below */
  outline: none;
}

.ui-slider:focus-visible::-webkit-slider-thumb {
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--td-brand-color) 30%, transparent);
}

/* Firefox */
.ui-slider::-moz-range-track {
  height: 4px;
  border-radius: 2px;
  background: var(--td-component-border, var(--mc-app-pattern));
}

.ui-slider::-moz-range-progress {
  height: 4px;
  border-radius: 2px;
  background: var(--td-brand-color);
}

.ui-slider::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--td-bg-color-container);
  border: 2px solid var(--td-brand-color);
}
</style>
