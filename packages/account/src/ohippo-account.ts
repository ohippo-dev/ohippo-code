import { chmod, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const ISSUER = 'https://clerk.loophole-ai.com';
const CLIENT_ID = 'Za7rMEhhZF5lkFP2';
const API_URL = 'https://auth-api.garvagnihotri22.workers.dev';

const dir = join(homedir(), '.ohippo');
const file = join(dir, 'account.json');

interface Saved {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  userId: string;
  name?: string;
}

export interface OhippoDeviceLogin {
  url: string;
  userCode: string;
  done: Promise<string>;
}

async function post(path: string, body: Record<string, string>) {
  const res = await fetch(ISSUER + path, { method: 'POST', body: new URLSearchParams(body) });
  const data = (await res.json()) as Record<string, any>;
  return { ok: res.ok, data };
}

async function save(token: Record<string, any>, previous?: Saved): Promise<string> {
  const res = await fetch(API_URL, {
    headers: { Authorization: `Bearer ${token['access_token']}` },
  });
  if (!res.ok) throw new Error(`Account server rejected the login (${res.status})`);
  const { userId } = (await res.json()) as { userId: string };
  let name = previous?.name;
  try {
    const info = await fetch(`${ISSUER}/oauth/userinfo`, {
      headers: { Authorization: `Bearer ${token['access_token']}` },
    });
    if (info.ok) {
      const user = (await info.json()) as Record<string, string | undefined>;
      name = user['name']?.trim() || user['preferred_username'] || user['given_name'] || name;
    }
  } catch {}
  const saved: Saved = {
    name,
    accessToken: token['access_token'],
    refreshToken: token['refresh_token'] ?? previous?.refreshToken,
    expiresAt: Date.now() + Number(token['expires_in'] ?? 3600) * 1000,
    userId,
  };
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(saved), { mode: 0o600 });
  await rename(tmp, file);
  await chmod(file, 0o600);
  return userId;
}

export async function startOhippoLogin(): Promise<OhippoDeviceLogin> {
  const { ok, data } = await post('/oauth/device_authorization', {
    client_id: CLIENT_ID,
    scope: 'profile email offline_access',
  });
  if (!ok) throw new Error(data['error_description'] ?? data['error']);

  const poll = async (): Promise<string> => {
    let wait = Number(data['interval'] ?? 5);
    const end = Date.now() + Number(data['expires_in']) * 1000;
    while (Date.now() < end) {
      await new Promise((resolve) => setTimeout(resolve, wait * 1000));
      const token = await post('/oauth/token', {
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
        device_code: data['device_code'],
        client_id: CLIENT_ID,
      });
      if (token.ok) return save(token.data);
      if (token.data['error'] === 'slow_down') wait += 5;
      else if (token.data['error'] !== 'authorization_pending') {
        throw new Error(token.data['error']);
      }
    }
    throw new Error('Login code expired');
  };

  return {
    url: data['verification_uri_complete'] ?? data['verification_uri'],
    userCode: data['user_code'],
    done: poll(),
  };
}

async function load(): Promise<Saved | undefined> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as Saved;
  } catch {
    return undefined;
  }
}

export async function getOhippoAccount(): Promise<{ userId: string; name?: string; accessToken: string } | null> {
  const saved = await load();
  if (saved === undefined) return null;
  if (saved.expiresAt > Date.now() + 60_000) return saved;
  if (saved.refreshToken === undefined) return null;
  const token = await post('/oauth/token', {
    grant_type: 'refresh_token',
    refresh_token: saved.refreshToken,
    client_id: CLIENT_ID,
  });
  if (!token.ok) return null;
  await save(token.data, saved);
  return (await load()) ?? null;
}

export async function logoutOhippoAccount(): Promise<void> {
  await rm(file, { force: true });
}
