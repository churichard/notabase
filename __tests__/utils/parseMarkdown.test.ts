import { Descendant, Element, Text } from 'slate';
import parseMarkdown from 'utils/parseMarkdown';

/** Describes nodes as nested arrays of types and text, to compare them. */
const describeNodes = (nodes: Descendant[]): unknown[] =>
  nodes.map((node) => {
    if (Text.isText(node)) {
      const { text, ...marks } = node;
      return Object.keys(marks).length > 0 ? [text, marks] : text;
    }
    return { [(node as Element).type]: describeNodes(node.children) };
  });

const parse = (markdown: string) => describeNodes(parseMarkdown(markdown));

describe('parseMarkdown', () => {
  it('keeps numbered and nested lists', () => {
    expect(parse('1. a\n   - b\n2. c')).toEqual([
      {
        'numbered-list': [
          { 'list-item': ['a'] },
          { 'bulleted-list': [{ 'list-item': ['b'] }] },
          { 'list-item': ['c'] },
        ],
      },
    ]);
  });

  it('joins a numbered list that is split up by bullets', () => {
    expect(parse('1. a\n- b\n2. c\n- d\n\ntext')).toEqual([
      {
        'numbered-list': [
          { 'list-item': ['a'] },
          { 'bulleted-list': [{ 'list-item': ['b'] }] },
          { 'list-item': ['c'] },
          { 'bulleted-list': [{ 'list-item': ['d'] }] },
        ],
      },
      { paragraph: ['text'] },
    ]);
  });

  it('does not join separate numbered lists', () => {
    expect(parse('1. a\n\ntext\n\n1. b')).toEqual([
      { 'numbered-list': [{ 'list-item': ['a'] }] },
      { paragraph: ['text'] },
      { 'numbered-list': [{ 'list-item': ['b'] }] },
    ]);
  });

  it('pulls check list items out of lists', () => {
    expect(parse('- [ ] a\n- [x] b')).toEqual([
      { 'check-list-item': ['a'] },
      { 'check-list-item': ['b'] },
    ]);
  });

  it('keeps all of the content of a list item', () => {
    expect(
      parse('- a ![](https://a.com/x.png)\n\n  b\n\n  ```\n  c\n  ```\n- d')
    ).toEqual([
      {
        'bulleted-list': [
          { 'list-item': ['a ', '\n', 'b'] },
          { image: [''] },
          { 'code-block': ['c'] },
          { 'list-item': ['d'] },
        ],
      },
    ]);
  });

  it('keeps links inside of formatted text', () => {
    expect(parse('**a [b](https://a.com) _c_ [[Note]]**')).toEqual([
      {
        paragraph: [
          ['a ', { bold: true }],
          { link: [['b', { bold: true }]] },
          [' ', { bold: true }],
          ['c', { bold: true, italic: true }],
          [' ', { bold: true }],
          { 'note-link': [['Note', { bold: true }]] },
        ],
      },
    ]);
  });

  it('keeps line breaks', () => {
    expect(parse('a\nb  \nc\\\nd')).toEqual([
      { paragraph: ['a\nb', '\n', 'c', '\n', 'd'] },
    ]);
  });

  it.each([
    ['tables', '| a | b |\n| --- | --- |\n| 1 | 2 |'],
    ['html', '<div>\nhi\n</div>'],
  ])('keeps the source of %s', (_, markdown) => {
    expect(parse(`${markdown}\n\ntext`)).toEqual([
      { paragraph: [markdown] },
      { paragraph: ['text'] },
    ]);
  });

  it('keeps the source of footnotes and reference links', () => {
    expect(
      parse('a[^1] [b][c]\n\n[^1]: note\n\n[c]: https://example.com')
    ).toEqual([
      { paragraph: ['a', '[^1]', ' ', '[b][c]'] },
      { paragraph: ['[^1]: note'] },
      { paragraph: ['[c]: https://example.com'] },
    ]);
  });
});
