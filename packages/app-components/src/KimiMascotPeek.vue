<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';

const svgRef = ref<SVGSVGElement | null>(null);
let blinkTimer: ReturnType<typeof setTimeout> | undefined;
let enterTimer: ReturnType<typeof setTimeout> | undefined;

function blinkOnce(): void {
  const el = svgRef.value;
  if (!el) return;
  el.classList.remove('blink-now');
  void el.getBoundingClientRect();
  el.classList.add('blink-now');
  clearTimeout(blinkTimer);
  blinkTimer = setTimeout(() => el.classList.remove('blink-now'), 300);
}

function playEntrance(): void {
  const el = svgRef.value;
  if (!el) return;
  el.classList.remove('peek-enter');
  void el.getBoundingClientRect();
  el.classList.add('peek-enter');
  clearTimeout(enterTimer);
  enterTimer = setTimeout(() => el.classList.remove('peek-enter'), 700);
}

defineExpose({ playEntrance });

onBeforeUnmount(() => {
  clearTimeout(blinkTimer);
  clearTimeout(enterTimer);
});
</script>

<template>
  <svg
    ref="svgRef"
    class="mascot-peek"
    viewBox="20 26.5 80 45"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    style="color: var(--color-text)"
    @click="blinkOnce"
  >
    <defs>
      <mask id="hippo-peek-eyes" maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">
        <rect x="0" y="0" width="120" height="120" fill="white" />
        <g class="eyes" fill="black"><rect x="44.04" y="50.4" width="9.12" height="16.2" rx="4.56" /><rect x="67.08" y="50.4" width="9.0" height="16.2" rx="4.5" /></g>
      </mask>
    </defs>
    <path d="M54.1 93.1C40.67 92.88 34.25 91.32 28.22 86.83C22.56 82.62 19.64 75.43 20.69 68.29C21.15 65.16 22.67 61.72 25.08 58.32C26.26 56.66 26.51 56.19 27.49 53.7C28.53 51.06 29.71 48.77 31.24 46.45C33.57 42.91 33.58 42.7 31.56 41.16C27.19 37.83 27.66 31.54 32.52 28.38C36.86 25.55 41.95 26.74 45.28 31.36C46.66 33.29 47.11 33.42 49.68 32.7C56.44 30.79 63.88 30.75 70.08 32.59C72.93 33.44 73.46 33.3 74.91 31.33C77.17 28.28 79.64 26.88 82.8 26.88C90.43 26.88 94.79 36.45 89.13 40.78C86.58 42.72 86.58 42.82 88.93 46.39C90.71 49.11 91.81 51.26 92.86 54.08C93.76 56.48 93.84 56.65 94.96 58.17C98.44 62.93 99.81 67.39 99.47 72.85C98.91 81.9 92.01 89.14 81.6 91.61C76.34 92.86 67.64 93.34 54.1 93.1Z" fill="currentColor" mask="url(#hippo-peek-eyes)" />
  </svg>
</template>

<style scoped>
.mascot-peek {
  display: block;
  width: 100%;
  height: auto;
  cursor: pointer;
  user-select: none;
  touch-action: manipulation;
}
.eyes {
  transform-box: fill-box;
  transform-origin: center;
  transition: transform var(--duration-fast) var(--ease-out);
}
.mascot-peek.blink-now .eyes {
  transform: scaleY(0.08);
}
.mascot-peek.peek-enter .eyes {
  animation: peek-enter-blink 0.24s var(--ease-in-out) 0.45s backwards;
}
@keyframes peek-enter-blink {
  0%, 100% { transform: scaleY(1); }
  50% { transform: scaleY(0.08); }
}
@media (prefers-reduced-motion: reduce) {
  .eyes {
    transition: none;
  }
  .mascot-peek.peek-enter .eyes {
    animation: none;
  }
}
</style>
