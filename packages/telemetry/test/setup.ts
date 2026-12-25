import { useIsolatedTestProcess } from '@ohippo/testkit/vitest/preset';

useIsolatedTestProcess({ set: { KIMI_DISABLE_TELEMETRY: undefined } });
