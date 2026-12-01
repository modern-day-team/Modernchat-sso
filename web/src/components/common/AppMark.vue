<template>
  <!-- Brand mark: filled brand-colour square + chat bubble + lock. Pure geometry, no external asset (this repo has no favicon). -->
  <span class="app-mark" aria-hidden="true">
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v6a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.4V15A2.5 2.5 0 0 1 4 12.5v-6Z" />
      <rect x="9.5" y="8.5" width="5" height="4" rx="1" />
      <path d="M10.5 8.5V7a1.5 1.5 0 0 1 3 0v1.5" />
    </svg>
  </span>
</template>

<style scoped>
.app-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border-radius: var(--mc-radius-sm);
  background: var(--td-brand-color);
  color: var(--td-text-color-anti);
}
</style>