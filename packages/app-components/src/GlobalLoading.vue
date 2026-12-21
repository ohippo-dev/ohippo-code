<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { Spinner } from '@moonshot-ai/app-ui';
import type { BootStage, ConnectIssue } from '@moonshot-ai/app-core/lib';

const props = defineProps<{
  stage?: BootStage;
  retries?: number;
  issue?: ConnectIssue | null;
}>();

const { t } = useI18n();

const stageLabel = computed(() => {
  let label: string;
  switch (props.stage) {
    case 'auth':
      label = t('app.connectingStageAuth');
      break;
    case 'server':
      label = t('app.connectingStageServer');
      break;
    case 'config':
      label = t('app.connectingStageConfig');
      break;
    case 'sessions':
      label = t('app.connectingStageSessions');
      break;
    case 'session':
      label = t('app.connectingStageSession');
      break;
    default:
      return '';
  }
  if (props.retries !== undefined && props.retries > 0) {
    label += t('app.connectingRetrySuffix', { n: props.retries });
  }
  return label;
});

const issueTitle = computed(() => {
  switch (props.issue?.kind) {
    case 'network':
      return t('app.connectingIssueNetworkTitle');
    case 'timeout':
      return t('app.connectingIssueTimeoutTitle');
    case 'api':
      return t('app.connectingIssueApiTitle');
    case 'unknown':
      return t('app.connectingIssueUnknownTitle');
    default:
      return '';
  }
});

const issueMessage = computed(() => {
  switch (props.issue?.kind) {
    case 'network':
      return t('app.connectingIssueNetworkMessage');
    case 'timeout':
      return t('app.connectingIssueTimeoutMessage');
    case 'api':
    case 'unknown':
      return props.issue.message;
    default:
      return '';
  }
});
</script>

<template>
  <div class="gload" role="status" :aria-label="t('app.connecting')">
    <div class="gload-box">
      <svg class="gload-logo" viewBox="0 0 52 8" fill="currentColor" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M1 1h6v1h-6zM10 1h2v1h-2zM16 1h2v1h-2zM20 1h2v1h-2zM24 1h7v1h-7zM34 1h7v1h-7zM44 1h7v1h-7zM0 2h8v1h-8zM10 2h2v1h-2zM16 2h2v1h-2zM20 2h2v1h-2zM24 2h8v1h-8zM34 2h8v1h-8zM44 2h8v1h-8zM0 3h2v1h-2zM6 3h2v1h-2zM10 3h2v1h-2zM16 3h2v1h-2zM20 3h2v1h-2zM24 3h2v1h-2zM30 3h2v1h-2zM34 3h2v1h-2zM40 3h2v1h-2zM44 3h2v1h-2zM50 3h2v1h-2zM0 4h2v1h-2zM6 4h2v1h-2zM10 4h8v1h-8zM20 4h2v1h-2zM24 4h8v1h-8zM34 4h8v1h-8zM44 4h2v1h-2zM50 4h2v1h-2zM0 5h2v1h-2zM6 5h2v1h-2zM10 5h8v1h-8zM20 5h2v1h-2zM24 5h7v1h-7zM34 5h7v1h-7zM44 5h2v1h-2zM50 5h2v1h-2zM0 6h8v1h-8zM10 6h2v1h-2zM16 6h2v1h-2zM20 6h2v1h-2zM24 6h2v1h-2zM34 6h2v1h-2zM44 6h8v1h-8zM1 7h6v1h-6zM10 7h2v1h-2zM16 7h2v1h-2zM20 7h2v1h-2zM24 7h2v1h-2zM34 7h2v1h-2zM44 7h7v1h-7z" />
      </svg>
      <Spinner size="md" :label="t('app.connecting')" />
      <div class="gload-textbox">
        <div class="gload-text">{{ t('app.connecting') }}</div>
        <div v-if="stageLabel" class="gload-stage">{{ stageLabel }}</div>
        <div v-if="issueTitle" class="gload-issue">{{ issueTitle }}</div>
        <div v-if="issueMessage" class="gload-issue-detail">{{ issueMessage }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.gload {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  min-width: 100vw;
  min-height: 100dvh;
  z-index: var(--z-toast);
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-bg);
}
.gload-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 22px;
  transform: translateY(-6%);
}
.gload-logo {
  width: 128px;
  height: auto;
  color: var(--color-text);
  animation: gload-pop 0.55s cubic-bezier(0.22, 1, 0.36, 1) both;
}
.gload-text {
  font-family: var(--font-mono);
  font-size: var(--text-base);
  color: var(--color-text-faint);
  letter-spacing: 0.04em;
}
.gload-textbox {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.gload-stage {
  font-size: var(--text-sm);
  color: var(--color-text-faint);
}
.gload-issue {
  max-width: 420px;
  text-align: center;
  font-size: var(--text-xs);
  color: var(--color-warning);
  overflow-wrap: anywhere;
}
.gload-issue-detail {
  max-width: 420px;
  text-align: center;
  font-size: var(--text-xs);
  color: var(--color-text-faint);
  overflow-wrap: anywhere;
}
@keyframes gload-pop {
  from { opacity: 0; transform: translateY(6px) scale(0.96); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@media (prefers-reduced-motion: reduce) {
  .gload-logo { animation: none; }
}

.gload-text { font-family: var(--font-ui); }
</style>
