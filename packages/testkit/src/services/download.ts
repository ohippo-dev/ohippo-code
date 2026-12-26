import { TestkitError } from '#/errors';

export function createAssetDownload(content: string | Uint8Array, advertisedBytes = Buffer.byteLength(content)) {
  const downloads: string[] = [];
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
    if (method !== 'GET') throw new TestkitError(`Unexpected download method ${method} for ${url}`);
    downloads.push(url);
    const body = typeof content === 'string' ? content : new Uint8Array(content);
    return new Response(body, { headers: { 'content-length': String(advertisedBytes) } });
  };
  return { fetch, downloads };
}
