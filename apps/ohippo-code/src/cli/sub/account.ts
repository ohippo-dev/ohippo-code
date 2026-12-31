import {
  getOhippoAccount,
  logoutOhippoAccount,
  startOhippoLogin,
} from '@ohippo/kimi-code-account/ohippo-account';
import type { Command } from 'commander';

export function registerAccountCommand(parent: Command): void {
  const account = parent.command('account').description('Manage your Ohippo account.');

  account
    .command('login')
    .description('Sign in to your Ohippo account.')
    .action(async () => {
      const login = await startOhippoLogin();
      process.stdout.write(`Open: ${login.url}\nCode: ${login.userCode}\nWaiting for approval...\n`);
      process.stdout.write(`Signed in as ${await login.done}\n`);
    });

  account
    .command('whoami')
    .description('Show the signed-in Ohippo account.')
    .action(async () => {
      const user = await getOhippoAccount();
      process.stdout.write(user ? `${user.name ?? user.userId}\n` : 'Not signed in.\n');
    });

  account
    .command('logout')
    .description('Sign out of your Ohippo account.')
    .action(async () => {
      await logoutOhippoAccount();
      process.stdout.write('Signed out.\n');
    });
}
