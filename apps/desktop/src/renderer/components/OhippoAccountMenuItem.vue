<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { toast } from '@ohippo/app-client/client';
import { Icon, MenuItem } from '@ohippo/app-ui';
import { getKimiWebApi } from '../api';

const userId = ref<string | null>(null);
const name = ref<string | null>(null);
const busy = ref(false);

onMounted(async () => {
  try {
    const account = await getKimiWebApi().getOhippoAccount();
    userId.value = account.userId;
    name.value = account.name ?? null;
  } catch {
    // Leave it as signed out; clicking will report any real error.
  }
});

async function onClick(): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  try {
    if (userId.value) {
      userId.value = (await getKimiWebApi().logoutOhippoAccount()).userId;
      return;
    }
    const login = await getKimiWebApi().startOhippoLogin();
    window.open(login.url, '_blank', 'noopener');
    toast({
      variant: 'info',
      position: 'bottom-right',
      title: 'Finish signing in in your browser',
      message: `Code: ${login.userCode}`,
    });
  } catch (error) {
    toast({
      variant: 'danger',
      position: 'bottom-right',
      title: 'Ohippo account',
      message: error instanceof Error ? error.message : String(error),
    });
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <MenuItem @click="void onClick()">
    <Icon name="user" size="sm" />
    <span class="user-menu-item-label">
      {{ !userId ? 'Sign in to Ohippo' : name ? `Sign out (${name})` : 'Sign out of Ohippo' }}
    </span>
  </MenuItem>
</template>
