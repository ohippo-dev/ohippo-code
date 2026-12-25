import { toast } from '@ohippo/app-client/client';
import type { SwitchManagedWorkspaceOutcome } from '@ohippo/app-client/stores';
import { BUSINESS_WORKSPACE_DISABLED_ERROR_CODE } from '@ohippo/app-core/api';

type FailedSwitchManagedWorkspaceOutcome = Extract<SwitchManagedWorkspaceOutcome, { readonly ok: false }>;

export function showWorkspaceSwitchFailureToast(
  outcome: FailedSwitchManagedWorkspaceOutcome,
  t: (key: string) => string,
): void {
  if (outcome.revoked) return;
  if (outcome.errorCode === BUSINESS_WORKSPACE_DISABLED_ERROR_CODE) {
    toast({
      variant: 'danger',
      position: 'bottom-right',
      title: t('account.workspaceDisabledTitle'),
      message: t('account.workspaceDisabledHint'),
    });
    return;
  }
  if (outcome.message) {
    toast({
      variant: 'danger',
      position: 'bottom-right',
      title: t('account.switchFailedTitle'),
      message: outcome.message,
    });
  }
}
