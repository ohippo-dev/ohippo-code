import type {
  FlagDefinitionInput,
  FlagId,
} from '@ohippo/agent-core-v2/app/flag/flagRegistry';

export {
  BETA_MASTER_CONFIG_KEY,
  MASTER_ENV,
} from '@ohippo/agent-core-v2/app/flag/experimentalConfig';
export type { ExperimentalBucketConfig } from '@ohippo/agent-core-v2/app/flag/experimentalConfig';
export { EXPERIMENTAL_PROFILES } from '@ohippo/agent-core-v2/app/flag/flagRegistry';
export type {
  BetaMasterSwitchSource,
  BetaMasterSwitchState,
  ExperimentalFeatureState,
  ExperimentalFlagMap,
  ExperimentalFlagSource,
} from '@ohippo/agent-core-v2/app/flag/flag';
export type {
  ExperimentalEffectTiming,
  ExperimentalProfile,
  ExperimentalStage,
  ExperimentalSurface,
  FlagDefinitionInput,
  FlagId,
  FlagSurface,
} from '@ohippo/agent-core-v2/app/flag/flagRegistry';

export type FlagDefinition = FlagDefinitionInput & { readonly id: FlagId };
