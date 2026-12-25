import { createApp } from 'vue';
import { IconResolverKey } from '@ohippo/app-ui';
import { getIcon, type IconName } from '@ohippo/app-ui/icons';
import '@ohippo/app-ui/style.css';
import './pin.css';
import PinnedScreenshot from './PinnedScreenshot.vue';

const app = createApp(PinnedScreenshot);
app.provide(IconResolverKey, (name) => getIcon(name as IconName)?.component);
app.mount('#app');
