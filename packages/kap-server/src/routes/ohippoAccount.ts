import {
  getOhippoAccount,
  logoutOhippoAccount,
  startOhippoLogin,
} from '@ohippo/kimi-code-account/ohippo-account';

import { okEnvelope } from '../envelope';

type Handler = (req: { id: string }, reply: { send(payload: unknown): void }) => Promise<void>;

interface RouteHost {
  get(path: string, handler: Handler): unknown;
  post(path: string, handler: Handler): unknown;
  delete(path: string, handler: Handler): unknown;
}

export function registerOhippoAccountRoutes(app: RouteHost): void {
  app.get('/ohippo/account', async (req, reply) => {
    const user = await getOhippoAccount();
    reply.send(okEnvelope({ userId: user?.userId ?? null, name: user?.name ?? null }, req.id));
  });

  app.post('/ohippo/account', async (req, reply) => {
    const login = await startOhippoLogin();
    login.done.catch(() => {});
    reply.send(okEnvelope({ url: login.url, userCode: login.userCode }, req.id));
  });

  app.delete('/ohippo/account', async (req, reply) => {
    await logoutOhippoAccount();
    reply.send(okEnvelope({ userId: null }, req.id));
  });
}
