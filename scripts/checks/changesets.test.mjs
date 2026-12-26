import assert from 'node:assert/strict';
import { test } from 'node:test';

import { changesetProblems, main } from './changesets.mjs';

const config = { ignore: ['@ohippo/app-components', '@ohippo/app-ui'] };

await test('changesetProblems accepts product, library and empty frontmatter changesets', () => {
  const files = [
    { file: '.changeset/product.md', text: '---\n"ohippo": patch\n"ohippo-desktop": minor\n---\n\nFix a bug.\n' },
    { file: '.changeset/crlf.md', text: '---\r\n"kimi-code": major\r\n---\r\nWindows fix.\r\n' },
    { file: '.changeset/empty.md', text: '---\n---\n' },
    { file: '.changeset/no-trailing-newline.md', text: '---\n"@ohippo/agent-core-v2": patch\n---' },
  ];
  assert.deepEqual(changesetProblems(config, files), []);
});

await test('changesetProblems rejects changesets that reference ignored packages, alone or mixed', () => {
  for (const text of [
    '---\n"@ohippo/app-components": patch\n---\n\nInternal UI change.\n',
    '---\n"@ohippo/app-ui": patch\n"ohippo": patch\n---\n\nMixed change.\n',
  ]) {
    const problems = changesetProblems(config, [{ file: '.changeset/ui.md', text }]);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /is in \.changeset\/config\.json "ignore", so changeset version never consumes this file/);
  }
});

await test('changesetProblems rejects malformed frontmatter and bump levels', () => {
  const cases = [
    ['no frontmatter', 'Just a summary.\n', /missing or invalid "---" frontmatter/],
    ['array frontmatter', '---\n- "ohippo"\n---\n', /frontmatter must map package names to bump levels/],
    ['invalid bump', '---\n"ohippo": feature\n---\n', /has invalid bump level "feature"/],
    ['invalid yaml', '---\n"ohippo": [patch\n---\n', /invalid YAML frontmatter/],
  ];
  for (const [name, text, pattern] of cases) {
    const problems = changesetProblems(config, [{ file: `.changeset/${name}.md`, text }]);
    assert.equal(problems.length, 1, name);
    assert.match(problems[0], pattern, name);
  }
});

await test('repository changesets only reference non-ignored packages', () => {
  assert.equal(main([]), 0);
});
