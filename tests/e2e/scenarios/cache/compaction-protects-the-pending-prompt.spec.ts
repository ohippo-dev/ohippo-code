import { finishWith, say, withUsage } from '@ohippo/testkit/model';

import { expect, expectSummary, scenario } from '../../support/scenario';

scenario(
  'keeps a pending correction outside both summary attempts when a nearly full window truncates the first summary',
  { config: { models: { testkit: { provider: 'testkit', model: 'testkit-model', maxContextSize: 131_072 } } } },
  async ({ product, model }) => {
    const task = 'Prepare a plan for the regional release.';
    const correction = 'Exclude the north coast and keep the inland route.';
    const partial = 'Unfinished regional plan';
    const summary = 'A regional plan is in progress.';
    model.script(withUsage({ input: 130_000, output: 5, cacheRead: 0 }, say('The first draft is ready.')), say('Route updated.'), say('Inland only.'));
    model.lane('compaction').script(finishWith('truncated', say(partial)), say(summary));

    await product.send(task);
    await product.waitIdle();
    await product.expectReply('The first draft is ready.');
    expect(model.requests('compaction'), 'check').toHaveLength(0);
    await product.send(correction);
    await product.waitIdle();
    await product.expectReply('Route updated.');
    await product.restart();
    await product.send('Which route remains?');
    await product.waitIdle();
    await product.expectReply('Inland only.');

    const attempts = model.requests('compaction');
    expect(attempts, 'check').toHaveLength(2);
    expect(attempts[0]!.texts('user'), 'check').toContain(task);
    expect(attempts[1]!.view.messages.length, 'check').toBeLessThan(attempts[0]!.view.messages.length);
    for (const attempt of attempts) {
      expect(attempt.rawBody.includes(correction), 'check').toBe(false);
      expect(attempt.texts('assistant'), 'check').toContain('The first draft is ready.');
    }
    for (const request of model.requests('main').slice(1)) {
      expectSummary(request, summary, [partial, 'The first draft is ready.']);
      expect(request.texts('user').filter(text => text === correction), 'check').toHaveLength(1);
      expect(request.rawBody.indexOf(correction), 'check').toBeGreaterThan(request.rawBody.indexOf(summary));
    }
    const entries = model.promptCache().filter(entry => entry.role === 'main' || entry.role === 'compaction');
    expect(entries.map(entry => entry.role), 'check').toEqual(['main', 'compaction', 'compaction', 'main', 'main']);
    expect(entries.map(entry => entry.rejected), 'check').toEqual([false, false, false, false, false]);
    expect(entries.map(entry => entry.baseline), 'check').toEqual([undefined, entries[0]!.request, entries[0]!.request, entries[0]!.request, entries[3]!.request]);
    expect(entries.map(entry => entry.break?.part), 'check').toEqual([undefined, undefined, 'history', 'history', undefined]);
  },
);
