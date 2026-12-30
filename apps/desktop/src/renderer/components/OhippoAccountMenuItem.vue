<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { toast } from '@ohippo/app-client/client';
import { Icon, MenuItem } from '@ohippo/app-ui';
import { getKimiWebApi } from '../api';

const userId = ref<string | null>(null);
const busy = ref(false);

onMounted(async () => {
  try {
    userId.value = (await getKimiWebApi().getOhippoAccount()).userId;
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
      {{ userId ? 'Sign out of Ohippo' : 'Sign in to Ohippo' }}
    </span>
  </MenuItem>
</template>
