// Chinese is not shipped. Tests that check Chinese text load it here.
import { messages as shippedMessages } from '../src/createKimiI18n';
import zhMessages from '../src/locales/zh';
Object.assign(shippedMessages, { zh: zhMessages });

import { useIsolatedTestProcess } from '@moonshot-ai/testkit/vitest/preset';

useIsolatedTestProcess();
