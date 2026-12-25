import { createApp } from 'vue';
import { useAppearance, useFontPrefs } from '@ohippo/app-core';
import { STORAGE_KEYS } from '@ohippo/app-core/lib';
import { IconResolverKey } from '@ohippo/app-ui';
import { createKimiI18n, detect } from '@ohippo/app-i18n';
import { getIcon, type IconName } from '@ohippo/app-ui/icons';
import BrowserOverlayMenu from './components/browser-overlay/BrowserOverlayMenu.vue';
import './style.css';

const appearance = useAppearance();
useFontPrefs();
const i18n = createKimiI18n({ locale: detect() });
window.addEventListener('storage', event => {
  if (event.key === 'kimi-web.color-scheme' && (event.newValue === 'light' || event.newValue === 'dark' || event.newValue === 'system')) appearance.setColorScheme(event.newValue);
  if (event.key === 'kimi-web.font-scale' && (event.newValue === 'small' || event.newValue === 'medium' || event.newValue === 'large' || event.newValue === 'xlarge')) appearance.setFontScale(event.newValue);
  if (event.key === STORAGE_KEYS.locale) i18n.global.locale.value = detect();
});

const app = createApp(BrowserOverlayMenu);
app.use(i18n);
app.provide(IconResolverKey, (name) => getIcon(name as IconName)?.component);
app.mount('#app');
