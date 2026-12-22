import isMarkdown from 'editor/isMarkdown';

describe('isMarkdown', () => {
  it.each([
    ['a bulleted list', '- a\n- b'],
    ['a numbered list', '1. a\n2. b'],
    ['a check list', 'Tasks\n- [ ] a'],
    ['a title', '# Title\n\nText'],
    ['a heading', 'Text\n\n## Heading\nText'],
    ['bold text', 'Some **bold text** here\nand here'],
    ['a link', 'See [this](https://example.com)\nand that'],
    ['a code block', 'Run:\n```js\n/* a */\n```'],
  ])('recognizes %s', (_, text) => {
    expect(isMarkdown(text)).toBe(true);
  });

  it.each([
    ['paragraphs', 'Dear Sam,\n\nThanks - see you at 5.\nPat'],
    ['one line that starts with a dash', 'Pat said:\n- maybe'],
    ['Python', '# Add\ndef add(a, **kwargs):\n    return a ** 2 ** 3'],
    ['a shell script', '#!/bin/sh\n# Install\nnpm install'],
    ['a block comment', '/**\n * Adds\n * numbers\n */\nadd();'],
    ['JavaScript', 'const a = b[0](c);\nconst d = a * b * c;'],
    ['snake case', 'my_long_name\n__init__'],
    ['negative numbers', '-1\n-2\n-3'],
  ])('ignores %s', (_, text) => {
    expect(isMarkdown(text)).toBe(false);
  });
});
