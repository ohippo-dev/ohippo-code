import type { Component } from '@moonshot-ai/pi-tui';
import { truncateToWidth, visibleWidth } from '@moonshot-ai/pi-tui';
import chalk from 'chalk';

import { effectiveModelAlias } from '@moonshot-ai/kimi-code-sdk/lite';

import { isRainbowDancing, renderDanceWelcomeHeader } from '#/tui/easter-eggs/dance';
import type { AppState } from '#/tui/types';
import { currentTheme } from '#/tui/theme';
import { ohippoLogo } from './ohippo-logo';
import { sessionWorkDir, sessionWorktree } from '#/tui/utils/session-work-dir';
import { abbreviateHome } from '#/utils/paths';

function pickArt(maxWidth: number): readonly string[] | undefined {
  for (const art of [ohippoLogo.wide, ohippoLogo.narrow, ohippoLogo.tiny]) {
    const width = Math.max(...art.map((row) => visibleWidth(row)));
    if (width <= maxWidth) return art;
  }
  return undefined;
}

export class WelcomeComponent implements Component {
  private state: AppState;

  constructor(state: AppState) {
    this.state = state;
  }

  invalidate(): void {}

  render(width: number): string[] {
    const safeWidth = Math.max(0, width);
    const primary = (s: string): string => chalk.hex(currentTheme.palette.primary)(s);
    const isLoggedOut = !this.state.model;
    const activeModel = this.state.availableModels[this.state.model];
    const effectiveActiveModel = activeModel === undefined ? undefined : effectiveModelAlias(activeModel);

    if (safeWidth < 24) {
      const title = chalk.bold.hex(currentTheme.palette.primary)('Welcome to Ohippo!');
      const prompt = isLoggedOut
        ? chalk.hex(currentTheme.palette.warning)('Run /provider to get started.')
        : chalk.hex(currentTheme.palette.textDim)('Send /help for help information.');
      const model = isLoggedOut
        ? chalk.hex(currentTheme.palette.warning)('not set, run /provider')
        : (effectiveActiveModel?.displayName ?? effectiveActiveModel?.model ?? this.state.model);
      return ['', title, prompt, `Model: ${model}`].map((line) =>
        truncateToWidth(line, safeWidth, '…'),
      );
    }

    const innerWidth = Math.max(1, safeWidth - 4);
    const pad = '  ';

    const dim = chalk.hex(currentTheme.palette.textDim);
    const labelStyle = chalk.bold.hex(currentTheme.palette.textDim);
    const art = pickArt(innerWidth);
    const title = truncateToWidth(chalk.bold.hex(currentTheme.palette.primary)('Welcome to Ohippo!'), innerWidth, '…');
    const hint = truncateToWidth(
      dim(isLoggedOut ? 'Run /provider to get started.' : 'Send /help for help information.'),
      innerWidth,
      '…',
    );

    let renderedHeaderLines = art === undefined ? [title, hint] : [...art.map((row) => primary(row)), '', hint];
    if (isRainbowDancing()) {
      renderedHeaderLines = renderDanceWelcomeHeader(['▐█▛█▛█▌', '▐█████▌'] as const, Math.max(4, innerWidth - 9), hint);
    }

    const modelValue = isLoggedOut
      ? chalk.hex(currentTheme.palette.warning)('not set, run /provider')
      : (effectiveActiveModel?.displayName ?? effectiveActiveModel?.model ?? this.state.model);

    const worktree = sessionWorktree(this.state);
    const infoLines = [
      labelStyle('Directory: ') + sessionWorkDir(this.state),
      ...(worktree === undefined
        ? []
        : [labelStyle('Worktree:  ') + `${worktree.name} of ${abbreviateHome(worktree.repoRoot)}`]),
      labelStyle('Session:   ') + this.state.sessionId,
      labelStyle('Model:     ') + modelValue,
      labelStyle('Version:   ') + this.state.version,
    ];

    if (this.state.mcpServersSummary) {
      infoLines.push(labelStyle('MCP:       ') + this.state.mcpServersSummary);
    }

    const contentLines: string[] = [...renderedHeaderLines, '', ...infoLines];

    const lines: string[] = [
      '',
      primary('╭' + '─'.repeat(safeWidth - 2) + '╮'),
      primary('│') + ' '.repeat(safeWidth - 2) + primary('│'),
    ];

    for (const content of contentLines) {
      const truncated = truncateToWidth(content, innerWidth, '…');
      const vis = visibleWidth(truncated);
      const rightPad = Math.max(0, innerWidth - vis);
      lines.push(primary('│') + pad + truncated + ' '.repeat(rightPad) + primary('│'));
    }

    lines.push(primary('│') + ' '.repeat(safeWidth - 2) + primary('│'));
    lines.push(primary('╰' + '─'.repeat(safeWidth - 2) + '╯'));
    lines.push('');

    return lines.map((line) => truncateToWidth(line, safeWidth, '…'));
  }
}
