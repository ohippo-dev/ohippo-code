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
    expect(entries.map(entry => entry.role), '请求角色顺序符合预期').toEqual(['main', 'compaction', 'compaction', 'main', 'main']);
    expect(entries.map(entry => entry.rejected), '只有第一次压缩被拒绝').toEqual([false, true, false, false, false]);
    expect(entries.map(entry => entry.baseline), '缓存基线符合预期').toEqual([undefined, entries[0]!.request, entries[0]!.request, entries[0]!.request, entries[3]!.request]);
    expect(entries.map(entry => entry.break?.part), '只有历史部分的缓存失效').toEqual([undefined, undefined, 'history', 'history', undefined]);
    expect(entries[2]!.explanation, '说明里给出被拒绝的原因').toBe(reason);
    expect(entries[3]!.explanation, '说明里指出压缩后历史重新开始').toBe('the history restarts after compaction');
    const [full, retry] = model.requests('compaction');
    expect(full!.texts('user'), '第一次压缩带着任务').toContain(task);
    expect(retry!.view.messages.length, '重试的消息更少').toBeLessThan(full!.view.messages.length);
    expect(retry!.texts('assistant'), '重试仍带着之前的回答').toContain('Manifest drafted.');
    for (const request of model.requests('main').slice(1)) {
      expectSummary(request, summary, ['Manifest drafted.']);
      expect(request.texts('user').filter(text => text === task), '任务在请求里只出现一次').toHaveLength(1);
    }
  },
);
