import { held, say, withUsage, write } from '@ohippo/testkit/model';

import { expect, expectCompactionChain, expectSummary, scenario } from '../../support/scenario';

scenario(
  'keeps a compacted history when the user quits during the first reply after rejecting a write',
  {},
  async ({ product, model, workspace }) => {
    const correction = 'Keep the report in memory only.';
    const summary = 'The report is ready for review.';
    model.script(
      withUsage({ input: 235_000, output: 25, cacheRead: 0 }, write({ path: 'report.txt', content: 'report' })),
      held('preview', say(['Previewing the report.', ' Report preview complete.']), 1),
      say('Kept in memory.'),
      say('No file saved.'),
    );
    model.lane('compaction').script(say(summary));
    await product.send('Prepare a report.');
    await product.expectApproval({ name: 'Write', target: 'report.txt' });
    await product.reject();
    const preview = await model.hold('preview').reached();
    expectSummary(preview, summary);
    await product.restartDuringTurn();
    expect(preview.state, 'check').toBe('aborted');
    await product.waitIdle();
    await product.send(correction);
    await product.waitIdle();
    await product.expectReply('Kept in memory.');
    await product.restart();
    await product.send('Was a file saved?');
    await product.waitIdle();
    await product.expectReply('No file saved.');
    await workspace.expectMissing('report.txt');
    expectCompactionChain(model, ['main', 'compaction', 'rebuilt', 'main', 'main']);
    expect(model.requests('compaction')[0]!.rawBody.includes(correction), 'check').toBe(false);
    expect(model.requests('main')[3]!.texts('assistant'), 'check').toContain('Kept in memory.');
    for (const request of model.requests('main').slice(2)) {
      expectSummary(request, summary, ['Report preview complete.']);
      expect(request.texts('user').filter(text => text === correction), 'check').toHaveLength(1);
    }
  },
);
