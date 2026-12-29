import { PROVIDER_ID_PATTERN } from './providerForm';

export interface ProviderPreset {
  key: string;
  catalogId: string;
  catalogIds?: readonly string[];
  providerId?: string;
  preferPresetName?: boolean;
  nameKey: string;
  descKey: string;
  icon: 'anthropic' | 'openai' | 'openrouter' | 'google' | 'xai' | 'mistral' | 'groq';
  baseUrl: string;
  wireType: 'anthropic' | 'openai' | 'google-genai';
  tagKey: string;
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    key: 'anthropic',
    catalogId: 'anthropic',
    baseUrl: 'https://api.anthropic.com',
    wireType: 'anthropic',
    nameKey: 'providers.presets.anthropic.name',
    descKey: 'providers.presets.anthropic.desc',
    icon: 'anthropic',
    tagKey: 'providers.tags.paygo',
  },
  {
    key: 'openai',
    catalogId: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    wireType: 'openai',
    nameKey: 'providers.presets.openai.name',
    descKey: 'providers.presets.openai.desc',
    icon: 'openai',
    tagKey: 'providers.tags.paygo',
  },
  {
    key: 'openrouter',
    catalogId: 'openrouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    wireType: 'openai',
    nameKey: 'providers.presets.openrouter.name',
    descKey: 'providers.presets.openrouter.desc',
    icon: 'openrouter',
    tagKey: 'providers.tags.paygo',
  },
  {
    key: 'google',
    catalogId: 'google',
    baseUrl: 'https://generativelanguage.googleapis.com',
    wireType: 'google-genai',
    nameKey: 'providers.presets.google.name',
    descKey: 'providers.presets.google.desc',
    icon: 'google',
    tagKey: 'providers.tags.paygo',
  },
  {
    key: 'xai',
    catalogId: 'xai',
    baseUrl: 'https://api.x.ai/v1',
    wireType: 'openai',
    nameKey: 'providers.presets.xai.name',
    descKey: 'providers.presets.xai.desc',
    icon: 'xai',
    tagKey: 'providers.tags.paygo',
  },
  {
    key: 'mistral',
    catalogId: 'mistral',
    baseUrl: 'https://api.mistral.ai/v1',
    wireType: 'openai',
    nameKey: 'providers.presets.mistral.name',
    descKey: 'providers.presets.mistral.desc',
    icon: 'mistral',
    tagKey: 'providers.tags.paygo',
  },
  {
    key: 'groq',
    catalogId: 'groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    wireType: 'openai',
    nameKey: 'providers.presets.groq.name',
    descKey: 'providers.presets.groq.desc',
    icon: 'groq',
    tagKey: 'providers.tags.paygo',
  },
];

export interface ProviderPresetMatch {
  preset: ProviderPreset;
}

const KIMI_CODING_ENDPOINTS: Readonly<Record<string, string>> = {
  'kimi-code-plan-cn': 'https://api.kimi.com/coding/v1',
  'kimi-code-plan-global': 'https://api.kimi.ai/coding/v1',
  'kimi-for-coding': 'https://api.kimi.com/coding/v1',
  'kimi-for-coding-global': 'https://api.kimi.ai/coding/v1',
};

export function kimiCodingProviderFor(catalogId: string): { type: 'kimi'; baseUrl: string } | null {
  const baseUrl = KIMI_CODING_ENDPOINTS[catalogId];
  return baseUrl === undefined ? null : { type: 'kimi', baseUrl };
}

export function catalogNameToProviderId(name: string, fallback: string): string {
  const cleaned = name
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^\p{L}\p{N}\-_ ]+/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return PROVIDER_ID_PATTERN.test(cleaned) ? cleaned : fallback;
}

export function presetProviderId(
  preset: ProviderPreset,
  entry?: { name: string },
): string {
  return preset.providerId ?? catalogNameToProviderId(entry?.name ?? '', preset.catalogId);
}

export function presetDisplayName(
  preset: ProviderPreset,
  entry: { name: string } | undefined,
  fallback: string,
): string {
  return preset.preferPresetName === true ? fallback : (entry?.name ?? fallback);
}

function presetCandidateIds(preset: ProviderPreset): readonly string[] {
  return [preset.catalogId, ...(preset.catalogIds ?? [])];
}

export function presetCatalogEntry<T extends { id: string }>(
  preset: ProviderPreset,
  entries: readonly T[],
): T | undefined {
  for (const id of preset.catalogIds ?? []) {
    const found = entries.find((e) => e.id === id);
    if (found !== undefined) return found;
  }
  return entries.find((e) => e.id === preset.catalogId);
}

export function presetCatalogId(
  preset: ProviderPreset,
  entries: readonly { id: string }[],
): string {
  return presetCatalogEntry(preset, entries)?.id ?? preset.catalogId;
}

export function matchProviderPreset(
  providerId: string,
  catalogEntries?: readonly { id: string; name: string }[],
): ProviderPresetMatch | null {
  const preset = PROVIDER_PRESETS.find((p) => {
    for (const id of presetCandidateIds(p)) {
      if (id === providerId) return true;
      const entry = catalogEntries?.find((e) => e.id === id);
      if (entry !== undefined && catalogNameToProviderId(entry.name, entry.id) === providerId) {
        return true;
      }
    }
    return false;
  });
  return preset === undefined ? null : { preset };
}

function hostOf(url: string): string | null {
  try {
    return new URL(url).host.toLowerCase();
  } catch {
    return null;
  }
}

export function matchProviderPresetByBaseUrl(
  baseUrl: string | undefined,
  catalogEntries: readonly { id: string; baseUrl: string | null }[],
): ProviderPresetMatch | null {
  if (baseUrl === undefined || baseUrl.trim() === '') return null;
  const host = hostOf(baseUrl.trim());
  if (host === null) return null;
  const preset = PROVIDER_PRESETS.find((p) => {
    for (const id of presetCandidateIds(p)) {
      const override = kimiCodingProviderFor(id);
      if (override !== null && hostOf(override.baseUrl) === host) return true;
      const entry = catalogEntries.find((e) => e.id === id);
      if (entry !== undefined && entry.baseUrl !== null && hostOf(entry.baseUrl) === host) {
        return true;
      }
    }
    return hostOf(p.baseUrl) === host;
  });
  return preset === undefined ? null : { preset };
}
