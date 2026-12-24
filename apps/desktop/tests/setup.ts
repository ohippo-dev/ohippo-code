// Chinese is not shipped. Tests that check Chinese text load it here.
import { messages as shippedMessages } from '../../../packages/app-i18n/src/createKimiI18n';
import zhMessages from '../../../packages/app-i18n/src/locales/zh';
Object.assign(shippedMessages, { zh: zhMessages });

import { useIsolatedTestProcess } from '@moonshot-ai/testkit/vitest/preset';

useIsolatedTestProcess({ keep: ['KIMI_NSIS_PATH'] });
