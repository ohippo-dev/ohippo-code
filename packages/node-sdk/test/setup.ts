import { useIsolatedTestProcess } from '@ohippo/testkit/vitest/preset';

useIsolatedTestProcess({ set: { KIMI_LOG_LEVEL: 'off' } });
