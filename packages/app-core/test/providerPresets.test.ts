import { describe, expect, it } from 'vitest';
import {
  catalogNameToProviderId,
  kimiCodingProviderFor,
  matchProviderPreset,
  matchProviderPresetByBaseUrl,
  presetCatalogId,
  presetDisplayName,
  presetProviderId,
  PROVIDER_PRESETS,
} from '../src/lib/providerPresets';

describe('PROVIDER_PRESETS', () => {
  it('keeps the curated brand order', () => {
    expect(PROVIDER_PRESETS.map((p) => p.key)).toEqual([
      'anthropic', 'openai', 'openrouter', 'google', 'xai', 'mistral', 'groq',
    ]);
  });

  it('gives every preset a unique catalog id and an https endpoint', () => {
    expect(new Set(PROVIDER_PRESETS.map((p) => p.catalogId)).size).toBe(PROVIDER_PRESETS.length);
    for (const preset of PROVIDER_PRESETS) {
      expect(preset.baseUrl).toMatch(/^https:/);
    }
  });
});

describe('matchProviderPreset', () => {
  it('matches catalog ids and display-name-derived ids', () => {
    expect(matchProviderPreset('groq')?.preset.key).toBe('groq');
    expect(matchProviderPreset('xAI', [{ id: 'xai', name: 'xAI' }])?.preset.key).toBe('xai');
    expect(matchProviderPreset('my-gateway')).toBeNull();
  });
});

describe('matchProviderPresetByBaseUrl', () => {
  it('matches every preset by its own endpoint', () => {
    for (const preset of PROVIDER_PRESETS) {
      expect(matchProviderPresetByBaseUrl(preset.baseUrl, [])?.preset.key).toBe(preset.key);
    }
  });

  it('returns null for unknown hosts and missing urls', () => {
    expect(matchProviderPresetByBaseUrl('https://api.example.com/v1', [])).toBeNull();
    expect(matchProviderPresetByBaseUrl(undefined, [])).toBeNull();
    expect(matchProviderPresetByBaseUrl('not-a-url', [])).toBeNull();
  });
});

describe('preset ids and names', () => {
  const preset = PROVIDER_PRESETS[0]!;

  it('uses the catalog id and display name', () => {
    expect(presetCatalogId(preset, [])).toBe('anthropic');
    expect(presetProviderId(preset, { name: 'Anthropic' })).toBe('Anthropic');
    expect(presetDisplayName(preset, undefined, 'fallback')).toBe('fallback');
  });
});

describe('catalogNameToProviderId', () => {
  it('strips rejected characters and falls back to the catalog id', () => {
    expect(catalogNameToProviderId('Z.AI Coding Plan', 'zai')).toBe('ZAI Coding Plan');
    expect(catalogNameToProviderId('...', 'openai')).toBe('openai');
  });
});

describe('kimiCodingProviderFor', () => {
  it('maps kimi catalog ids to the kimi protocol with v1 endpoints', () => {
    expect(kimiCodingProviderFor('kimi-for-coding')).toEqual({
      type: 'kimi',
      baseUrl: 'https://api.kimi.com/coding/v1',
    });
    expect(kimiCodingProviderFor('kimi-for-coding-global')).toEqual({
      type: 'kimi',
      baseUrl: 'https://api.kimi.ai/coding/v1',
    });
    expect(kimiCodingProviderFor('kimi-code-plan-cn')).toEqual({
      type: 'kimi',
      baseUrl: 'https://api.kimi.com/coding/v1',
    });
    expect(kimiCodingProviderFor('kimi-code-plan-global')).toEqual({
      type: 'kimi',
      baseUrl: 'https://api.kimi.ai/coding/v1',
    });
  });

  it('returns null for other catalog ids', () => {
    expect(kimiCodingProviderFor('deepseek')).toBeNull();
    expect(kimiCodingProviderFor('zai-coding-plan')).toBeNull();
  });
});
