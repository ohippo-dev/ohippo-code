import { watch } from 'vue';
import { permissionModeFromConfig } from '@ohippo/app-core/lib';
import { configStore } from '../stores/config';
import { permissionsStore } from '../stores/permissions';

function observeDaemonPermissionDefault(): () => void {
  return watch(
    () => configStore().config,
    (config) => {
      if (config === null) return;
      permissionsStore().setDaemonDefault(permissionModeFromConfig(config.defaultPermissionMode));
    },
    { immediate: true },
  );
}

export function usePermissionDefaults() {
  return { observeDaemonPermissionDefault };
}
