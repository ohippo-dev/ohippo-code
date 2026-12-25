import {
  ProviderCatalogService,
  type IProviderCatalogService,
} from '@ohippo/agent-core-v2/features/providerCatalog/catalog/providerCatalogService';

export function fakeModelCatalog(): IProviderCatalogService {
  const service = new ProviderCatalogService();
  service.loadProviderConfigs({}, undefined);
  service.loadModelRecords({}, undefined);
  return service;
}
