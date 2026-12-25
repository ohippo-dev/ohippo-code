import { getClientApi } from '@ohippo/app-client/client';
import { createLinkTitleResolver } from '@ohippo/app-composer/features/link';

export const resolveComposerLinkTitle = createLinkTitleResolver(async (href) => {
  const metadata = await getClientApi().getUrlMetadata(href);
  return metadata.title;
});
