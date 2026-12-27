import type { Command } from 'commander';

import { resolveAgentProfileSelection } from '#/cli/agent-selection';
import { finalizeHeadlessRun } from '#/cli/headless-exit';
import { resolveLaunchPaths } from '#/cli/launch-paths';
import type { CLIOptions } from '#/cli/options';
import { signalExitCode } from '#/cli/run-prompt';
import { getVersion } from '#/cli/version';
import { PROMPT_CLEANUP_TIMEOUT_MS } from '#/constant/app';
import { getDataDir } from '#/utils/paths';

const ACP_SHUTDOWN_SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const;

export function registerAcpCommand(parent: Command): void {
  parent
    .command('acp')
    .description('Run Ohippo as an Agent Client Protocol (ACP) server over stdio.')
    .action(async () => {
      const rootOptions = parent.opts<{
        environment?: string;
        environmentCwd?: string;
        agent?: string;
        agentFile?: string[];
        skillsDir?: string[];
      }>();
      if (rootOptions.environment !== undefined) {
        process.stderr.write(
          `error: Cannot use --environment with 'acp': ACP sessions run in the ACP client's own environment.\n`,
        );
        process.exit(1);
      }
      if (rootOptions.environmentCwd !== undefined) {
        process.stderr.write(
          `error: Cannot use --environment-cwd with 'acp': ACP sessions run in the ACP client's own environment.\n`,
        );
        process.exit(1);
      }
      const launch = await resolveLaunchSelection({
        agent: rootOptions.agent,
        agentFiles: rootOptions.agentFile ?? [],
        skillsDirs: rootOptions.skillsDir ?? [],
      });
      const shutdown = new AbortController();
      let exitCode = 0;
      const onSignal = (signal: NodeJS.Signals): void => {
        const code = signalExitCode(signal);
        if (shutdown.signal.aborted) process.exit(code);
        exitCode = code;
        process.exitCode = code;
        shutdown.abort();
        setTimeout(() => {
          process.exit(code);
        }, PROMPT_CLEANUP_TIMEOUT_MS).unref();
      };
      for (const signal of ACP_SHUTDOWN_SIGNALS) process.on(signal, onSignal);
      try {
        const { runAcpServer } = await import('@ohippo/acp-server');
        await runAcpServer({
          homeDir: getDataDir(),
          agentInfo: { name: 'Ohippo CLI', version: getVersion() },
          ...launch,
          signal: shutdown.signal,
        });
        await finalizeHeadlessRun(process, [process.stdout, process.stderr], () => exitCode);
      } catch (error) {
        process.stderr.write(`acp server: fatal error: ${String(error)}\n`);
        process.exit(1);
      } finally {
        for (const signal of ACP_SHUTDOWN_SIGNALS) process.off(signal, onSignal);
      }
    });
}

async function resolveLaunchSelection(opts: Pick<CLIOptions, 'agent' | 'agentFiles' | 'skillsDirs'>) {
  try {
    const workDir = process.cwd();
    return {
      ...resolveLaunchPaths(opts, workDir),
      agentProfile: await resolveAgentProfileSelection(opts, workDir),
    };
  } catch (error) {
    process.stderr.write(`error: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  }
}
