<script setup lang="ts">
defineProps<{
  label?: string;
  labelDetail?: string | null;
  staticLabel?: boolean;
}>();
</script>

<template>
  <div class="working-indicator" :class="{ 'static-label': staticLabel }" role="status">
    <span v-if="label || labelDetail" class="wi-label">
      {{ label }}<span v-if="labelDetail" aria-hidden="true"> · {{ labelDetail }}</span>
    </span>
    <slot />
  </div>
</template>

<style scoped>
.working-indicator {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-1-5) var(--space-3);
  align-self: flex-start;
  font-family: var(--markdown-font-family);
  font-size: var(--markdown-body-font-size);
  line-height: var(--markdown-body-line-height);
  color: var(--color-text-muted);
  user-select: none;
}

.wi-label {
  animation: ui-breathe 1.6s var(--ease-in-out) infinite;
}

.working-indicator.static-label .wi-label {
  animation: none;
}

@media (prefers-reduced-motion: reduce) {
  .wi-label {
    animation: none;
  }
}
</style>
