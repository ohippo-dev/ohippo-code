import { read, say } from '@ohippo/testkit/model';

import { expect, expectCompactionChain, expectSummary, scenario } from '../../support/scenario';

function log(name: string): string {
  const records = Array.from({ length: 384 }, (_, i) => `Record ${i} for ${name}: parcel inspected, number verified, shipping confirmed.`);
  return [`Start of ${name}`, ...records, `End of ${name}`, ''].join('\n');
}

const east = log('east manifest');
const west = log('west manifest');

scenario(
  'keeps the uncached input small after two manual compactions of large reads and a restart',
  { workspace: { 'east.log': east, 'west.log': west } },
  async ({ product, model, workspace }) => {
    const first = 'The east depot shipped its parcels.';
    const second = 'Both depots completed shipping.';
    model.script(read('east.log'), say('East checked.'), read('west.log'), say('West checked.'), say('Dispatch complete.'), say('No outstanding parcels.'));
    model.lane('compaction').script(say(first), say(second));

    await product.send('Check east.log.');
    await product.waitIdle();
    await product.expectReply('East checked.');
    await product.compact();
    await product.send('Check west.log.');
    await product.waitIdle();
    await product.expectReply('West checked.');
    await product.compact();
    await product.send('Are we done?');
    await product.waitIdle();
    await product.expectReply('Dispatch complete.');
    await product.restart();
    await product.send('Any parcels left?');
    await product.waitIdle();
    await product.expectReply('No outstanding parcels.');
    await workspace.expectFile('east.log', east);
    await workspace.expectFile('west.log', west);

    expectCompactionChain(model, ['main', 'main', 'compaction', 'rebuilt', 'main', 'compaction', 'rebuilt', 'main']);
    const requests = model.requests('main');
    const summaries = model.requests('compaction');
    const main = model.promptCache().filter(entry => entry.role === 'main');
    for (const [index, name] of ['east manifest', 'west manifest'].entries()) {
      const result = requests[2 * index + 1]!;
      const tools = result.view.messages.filter(message => message.role === 'tool');
      expect(tools, 'check').toHaveLength(1);
      expect(tools[0]!.text, 'check').toContain(`Start of ${name}`);
      expect(tools[0]!.text, 'check').toContain(`End of ${name}`);
      expect(summaries[index]!.view.messages.filter(message => message.role === 'tool'), 'check').toEqual(tools);
      const added = main[2 * index + 1]!.totalTokens - main[2 * index]!.totalTokens;
      const rebuilt = main[2 * index + 2]!;
      expect(rebuilt.totalTokens - rebuilt.reusedTokens, 'check').toBeLessThan(added / 2);
    }
    for (const request of requests.slice(2, 4)) expectSummary(request, first, ['Start of east manifest', 'End of east manifest', 'East checked.']);
    for (const request of requests.slice(4)) {
      expectSummary(request, second, [first, 'Start of west manifest', 'End of west manifest', 'West checked.']);
      expect(request.texts('tool'), 'check').toHaveLength(0);
    }
    const last = main[5]!;
    expect(last.totalTokens - last.reusedTokens, 'check').toBeLessThan((main[3]!.totalTokens - main[2]!.totalTokens) / 2);
    expect(requests[5]!.texts('assistant').filter(Boolean), 'check').toEqual(['Dispatch complete.']);
  },
);
