import { httpError, say } from '@ohippo/testkit/model';

import { expect, expectSummary, scenario } from '../../support/scenario';

const reason = 'the provider rejected the compaction as too long, and the retry leaves out the oldest message';

scenario(
  'reuses the compacted prefix after a rejected summary, a shorter retry and a restart',
  {},
  async ({ product, model }) => {
    const task = 'Prepare the shipping manifest.';
    const summary = 'The manifest has been prepared.';
    model.script(say('Manifest drafted.'), say('Cargo checked.'), say('Dispatch approved.'));
    await product.send(task);
    await product.waitIdle();
    await product.expectReply('Manifest drafted.');

    model.expectCacheBreak(reason, { at: 'history' });
    model.lane('compaction').script(httpError(400, { message: 'Context length exceeded' }), say(summary));
    await product.compact();
    await product.send('Check the cargo.');
    await product.waitIdle();
    await product.expectReply('Cargo checked.');
    await product.restart();
    await product.send('Approve dispatch.');
    await product.waitIdle();
    await product.expectReply('Dispatch approved.');

    const entries = model.promptCache().filter(entry => entry.role === 'main' || entry.role === 'compaction');
    expect(entries.map(entry => entry.role), 'check').toEqual(['main', 'compaction', 'compaction', 'main', 'main']);
    expect(entries.map(entry => entry.rejected), 'check').toEqual([false, true, false, false, false]);
    expect(entries.map(entry => entry.baseline), 'check').toEqual([undefined, entries[0]!.request, entries[0]!.request, entries[0]!.request, entries[3]!.request]);
    expect(entries.map(entry => entry.break?.part), 'check').toEqual([undefined, undefined, 'history', 'history', undefined]);
    expect(entries[2]!.explanation, 'check').toBe(reason);
    expect(entries[3]!.explanation, 'check').toBe('the history restarts after compaction');
    const [full, retry] = model.requests('compaction');
    expect(full!.texts('user'), 'check').toContain(task);
    expect(retry!.view.messages.length, 'check').toBeLessThan(full!.view.messages.length);
    expect(retry!.texts('assistant'), 'check').toContain('Manifest drafted.');
    for (const request of model.requests('main').slice(1)) {
      expectSummary(request, summary, ['Manifest drafted.']);
      expect(request.texts('user').filter(text => text === task), 'check').toHaveLength(1);
    }
  },
);
