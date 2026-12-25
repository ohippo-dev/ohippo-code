import type { Color } from '@ohippo/pi-tui';
import { spansFromAnsi } from '@ohippo/pi-tui/dom';

import { currentTheme, type ColorToken } from './theme';

export function themeColor(token: ColorToken): Color | undefined {
  const [node] = spansFromAnsi(currentTheme.fg(token, 'x'));
  return node === undefined || typeof node === 'string' ? undefined : node.style.color;
}
