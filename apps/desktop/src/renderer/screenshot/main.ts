import { createApp } from 'vue';
import { IconResolverKey } from '@ohippo/app-ui';
import { createKimiI18n } from '@ohippo/app-i18n';
import { getIcon, type IconName } from '@ohippo/app-ui/icons';
import '@ohippo/app-ui/style.css';
import './screenshot.css';
import ScreenshotOverlay from './ScreenshotOverlay.vue';

const app = createApp(ScreenshotOverlay);
app.use(createKimiI18n({}));
app.provide(IconResolverKey, (name) => getIcon(name as IconName)?.component);
app.mount('#app');
