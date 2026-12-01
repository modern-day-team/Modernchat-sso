<template>
  <div class="auth-scene" aria-hidden="true">
    <i class="auth-scene__glow" />
    <div class="auth-scene__shade" />
  </div>
</template>

<style scoped>
/* Auth scene (baseline common/AuthScene.vue approach): one brand-tinted base + a dark scrim;
   a single glow; motion is transform / opacity only and
   disabled under prefers-reduced-motion. No image backgrounds or effect options. */
.auth-scene {
  position: fixed;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  /* Base = brand colour darkened one step; text and card sit above the scrim, so contrast depends on the scrim only */
  background-color: var(--td-brand-color);
  background-image: linear-gradient(
    160deg,
    color-mix(in srgb, var(--td-brand-color) 88%, var(--td-bg-color-page)),
    color-mix(in srgb, var(--td-brand-color-active) 92%, var(--td-bg-color-page))
  );
}

.auth-scene__glow {
  position: absolute;
  width: 46vmax;
  height: 46vmax;
  left: -14vmax;
  top: -18vmax;
  border-radius: 50%;
  background: color-mix(in srgb, var(--td-brand-color-light) 55%, transparent);
  filter: blur(80px);
  will-change: transform, opacity;
  animation: auth-drift var(--mc-dur-drift) var(--mc-ease-in-out) infinite alternate;
}

/* Scrim: keeps card and text readable for any brand colour */
.auth-scene__shade {
  position: absolute;
  inset: 0;
  background: var(--mc-auth-image-scrim);
}

@keyframes auth-drift {
  from {
    transform: translate3d(0, 0, 0) scale(1);
  }
  to {
    transform: translate3d(6vmax, 5vmax, 0) scale(1.1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .auth-scene__glow {
    animation: none;
  }
}
</style>