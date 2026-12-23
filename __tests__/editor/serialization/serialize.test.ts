import {
  block,
  externalLink,
  noteLink,
  paragraph,
  tag,
} from '__fixtures__/content';
import serialize from 'editor/serialization/serialize';
import { ElementType } from 'types/slate';

const { BulletedList, NumberedList, ListItem } = ElementType;
const item = (text: string) => block(ListItem, text);

describe('serialize', () => {
  it.each([
    ['a paragraph', paragraph('Text'), 'Text\n\n'],
    ['an empty paragraph', paragraph(), '\n\n'],
    ['a large heading', block(ElementType.HeadingOne, 'One'), '# One\n'],
    ['a medium heading', block(ElementType.HeadingTwo, 'Two'), '## Two\n'],
    [
      'a small heading',
      block(ElementType.HeadingThree, 'Three'),
      '### Three\n',
    ],
    ['an empty heading', block(ElementType.HeadingOne), undefined],
    ['a quote', block(ElementType.Blockquote, 'Quote'), '> Quote\n\n'],
    [
      'a code block',
      block(ElementType.CodeBlock, 'a\n  b'),
      '```\na\n  b\n```\n',
    ],
    ['a divider', block(ElementType.ThematicBreak), '---\n\n'],
    [
      'an image with a caption',
      block(ElementType.Image, '', { url: 'https://a.co/b.png', caption: 'B' }),
      '![B](https://a.co/b.png)\n\n',
    ],
    [
      'an image without a caption',
      block(ElementType.Image, '', { url: 'https://a.co/b.png' }),
      '![https://a.co/b.png](https://a.co/b.png)\n\n',
    ],
    [
      'a checked item',
      block(ElementType.CheckListItem, 'Done', { checked: true }),
      '- [x] Done\n\n',
    ],
    [
      'an unchecked item',
      block(ElementType.CheckListItem, 'To do', { checked: false }),
      '- [ ] To do\n\n',
    ],
    [
      'nested lists',
      block(BulletedList, [
        item('A'),
        block(NumberedList, [item('B'), block(BulletedList, [item('C')])]),
        item('D'),
      ]),
      '- A\n   1. B\n      - C\n- D\n\n',
    ],
    [
      'links and tags',
      paragraph([
        { text: 'See ' },
        noteLink('1', 'Note'),
        noteLink('1', 'Note', { customText: 'custom' }),
        externalLink('https://a.co', 'site'),
        tag('tag'),
        { text: '' },
      ]),
      'See [[Note]][[Note|custom]][site](https://a.co)#tag\n\n',
    ],
  ])('exports %s', (_name, node, expected) => {
    expect(serialize(node)).toBe(expected);
  });

  it.each([
    [{ bold: true }, 'a **b** c'],
    [{ italic: true }, 'a _b_ c'],
    [{ strikethrough: true }, 'a ~~b~~ c'],
    [{ code: true }, 'a `b` c'],
    [{ underline: true }, 'a <u>b</u> c'],
    [{ highlight: true }, 'a <mark>b</mark> c'],
    [{ bold: true, italic: true }, 'a ***b*** c'],
    [{ bold: true, italic: true, strikethrough: true }, 'a ~~***b***~~ c'],
  ])('keeps the spaces outside of the marks %j', (marks, expected) => {
    expect(
      serialize(
        paragraph([{ text: 'a' }, { text: ' b ', ...marks }, { text: 'c' }])
      )
    ).toBe(`${expected}\n\n`);
  });
});
