import { inject } from 'vue';
import type { TaskItem } from '@ohippo/app-core/client/types';
import { panelApiKey } from '@ohippo/app-client/panel';
import { ModelDisplayKey, SubagentEffortKey } from '@ohippo/app-client/contracts';
import { formatDuration } from '@ohippo/app-core/lib';

export interface TaskListProps {
  tasks: TaskItem[];
  cancellingTaskIds?: Record<string, true>;
}

export interface TaskListEmits {
  cancel: [taskId: string];
}

export function useTaskList(props: TaskListProps, t: (key: string) => string) {
  const panelApi = inject(panelApiKey, undefined);
  const modelDisplay = inject(ModelDisplayKey, undefined);
  const subagentEffort = inject(SubagentEffortKey, undefined);

  function isCancelling(task: TaskItem): boolean {
    return props.cancellingTaskIds?.[task.id] === true;
  }

  function stateLabel(state: string): string {
    if (state === 'done') return t('tasks.stateDone');
    if (state === 'fail') return t('tasks.stateFail');
    if (state === 'cancelled') return t('tasks.stateCancelled');
    return t('tasks.running');
  }

  function durationLabel(task: TaskItem): string {
    if (typeof task.durationMs !== 'number') return '';
    return formatDuration(task.durationMs, {
      h: t('status.timeUnitHour'),
      m: t('status.timeUnitMinute'),
      s: t('status.timeUnitSecond'),
    });
  }

  return { panelApi, modelDisplay, subagentEffort, isCancelling, stateLabel, durationLabel };
}
