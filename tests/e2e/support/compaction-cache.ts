import type { FakeModel, ModelRequest, PromptCacheEntry } from '@ohippo/testkit/model';
import { expect } from '@playwright/test';

export function expectCompactionChain(model: FakeModel, steps: readonly ('main' | 'compaction' | 'rebuilt')[]): void {
  const entries = model.promptCache().filter(entry => entry.role === 'main' || entry.role === 'compaction');
  expect(entries.map(entry => entry.role), 'check').toEqual(steps.map(step => step === 'rebuilt' ? 'main' : step));
  let previous: PromptCacheEntry | undefined;
  for (const [index, entry] of entries.entries()) {
    expect(entry.rejected, 'check').toBe(false);
    expect(entry.baseline, 'check').toBe(previous?.request);
    const rebuilt = steps[index] === 'rebuilt';
    expect(entry.break?.part, 'check').toBe(rebuilt ? 'history' : undefined);
    expect(entry.explanation, 'check').toBe(rebuilt ? 'the history restarts after compaction' : undefined);
    if (previous && !rebuilt) {
      expect(entry.reusedTokens, 'check').toBeGreaterThanOrEqual(previous.totalTokens);
    }
    if (entry.role === 'main') previous = entry;
  }
}

export function expectSummary(request: ModelRequest, current: string, obsolete: readonly string[] = []): void {
  expect(request.texts('user').join('\n'), 'check').toContain(current);
  expect(request.rawBody.split(current).length - 1, 'check').toBe(1);
  for (const text of obsolete) {
    expect(request.rawBody.includes(text), 'check').toBe(false);
  }
}

export function expectTrailingStub(request: ModelRequest): void {
  const calls = request.view.messages.flatMap(message => message.calls);
  const result = request.view.messages.filter(message => message.role === 'tool').at(-1);
  expect(calls.at(-1)?.id, 'check').toBeTruthy();
  expect(calls.at(-1)?.name, 'check').toBe('Read');
  expect(result?.callId, 'check').toBe(calls.at(-1)?.id);
  expect(result?.text, 'check').toBe('[Tool result omitted for compaction]');
}
