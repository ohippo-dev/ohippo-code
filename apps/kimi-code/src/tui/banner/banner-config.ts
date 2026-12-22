import { RESOURCE_CONFIGS_PATH, type ClientConfigFetchOptions } from '@moonshot-ai/kimi-code-product/client-configs/node';
import { z } from 'zod';

import { ohippoUpdatesBaseUrl } from '#/constant/app';
import { clientConfigs } from '#/utils/client-configs';

const CONFIG_NAME = 'client_banner';
const BANNER_FETCH_TIMEOUT_MS = 3_000;

const bannerConfigSchema = z.looseObject({});

export type BannerConfig = z.infer<typeof bannerConfigSchema>;
export type BannerConfigFetchOptions = ClientConfigFetchOptions;

async function fetchBannerFromUpdatesServer(): Promise<BannerConfig | undefined> {
  try {
    const response = await fetch(`${ohippoUpdatesBaseUrl()}/banner.json`, {
      signal: AbortSignal.timeout(BANNER_FETCH_TIMEOUT_MS),
    });
    if (!response.ok) return undefined;
    const parsed = bannerConfigSchema.safeParse(await response.json());
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

export async function getBannerConfig(
  options: BannerConfigFetchOptions = {},
): Promise<BannerConfig | undefined> {
  const remote = await clientConfigs.fetch(CONFIG_NAME, bannerConfigSchema, {
    ...options,
    path: RESOURCE_CONFIGS_PATH,
  });
  if (remote !== undefined) return remote;
  return fetchBannerFromUpdatesServer();
}
