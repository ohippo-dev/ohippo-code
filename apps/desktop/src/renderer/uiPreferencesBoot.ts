import { uiPreferences } from '@ohippo/app-core/lib';
import { uiPreferencesServerKey } from './api/config';

uiPreferences.bind(uiPreferencesServerKey());
