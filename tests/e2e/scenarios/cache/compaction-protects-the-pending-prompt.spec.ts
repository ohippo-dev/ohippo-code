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
    expect(model.requests('compaction'), '此时还没有发起压缩').toHaveLength(0);
    await product.send(correction);
    await product.waitIdle();
    await product.expectReply('Route updated.');
    await product.restart();
    await product.send('Which route remains?');
    await product.waitIdle();
    await product.expectReply('Inland only.');

    const attempts = model.requests('compaction');
    expect(attempts, '压缩共尝试两次').toHaveLength(2);
    expect(attempts[0]!.texts('user'), '第一次压缩带着任务').toContain(task);
    expect(attempts[1]!.view.messages.length, '第二次压缩的消息更少').toBeLessThan(attempts[0]!.view.messages.length);
    for (const attempt of attempts) {
      expect(attempt.rawBody.includes(correction), '压缩请求里没有待处理的更正').toBe(false);
      expect(attempt.texts('assistant'), '压缩请求带着之前的回答').toContain('The first draft is ready.');
    }
    for (const request of model.requests('main').slice(1)) {
      expectSummary(request, summary, [partial, 'The first draft is ready.']);
      expect(request.texts('user').filter(text => text === correction), '更正在请求里只出现一次').toHaveLength(1);
      expect(request.rawBody.indexOf(correction), '更正排在摘要之后').toBeGreaterThan(request.rawBody.indexOf(summary));
    }
    const entries = model.promptCache().filter(entry => entry.role === 'main' || entry.role === 'compaction');
    expect(entries.map(entry => entry.role), '请求角色顺序符合预期').toEqual(['main', 'compaction', 'compaction', 'main', 'main']);
    expect(entries.map(entry => entry.rejected), '没有请求被拒绝').toEqual([false, false, false, false, false]);
    expect(entries.map(entry => entry.baseline), '缓存基线符合预期').toEqual([undefined, entries[0]!.request, entries[0]!.request, entries[0]!.request, entries[3]!.request]);
    expect(entries.map(entry => entry.break?.part), '只有历史部分的缓存失效').toEqual([undefined, undefined, 'history', 'history', undefined]);
  },
);
