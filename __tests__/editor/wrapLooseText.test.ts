import { Descendant } from 'slate';
import wrapLooseText from 'editor/wrapLooseText';
import { ElementType } from 'types/slate';

const paragraph = (...children: Descendant[]): Descendant => ({
  id: expect.any(String),
  type: ElementType.Paragraph,
  children,
});

const block: Descendant = {
  id: 'block',
  type: ElementType.HeadingOne,
  children: [{ text: 'block' }],
};

const link: Descendant = {
  id: 'link',
  type: ElementType.ExternalLink,
  url: 'https://example.com',
  children: [{ text: 'page' }],
};

const tag: Descendant = {
  id: 'tag',
  type: ElementType.Tag,
  name: 'todo',
  children: [{ text: '#todo' }],
};

describe('wrapLooseText', () => {
  it('returns the same content if every node is a block', () => {
    const content = [block];
    expect(wrapLooseText(content)).toBe(content);
  });

  it('puts loose text in paragraphs, in the same order', () => {
    expect(
      wrapLooseText([{ text: 'before' }, block, { text: 'after' }])
    ).toEqual([
      paragraph({ text: 'before' }),
      block,
      paragraph({ text: 'after' }),
    ]);
  });

  it('keeps text, formatting, links and tags on the same line', () => {
    const line = [{ text: 'see ' }, { text: 'this ', bold: true }, link, tag];
    expect(wrapLooseText([...line, block, tag])).toEqual([
      paragraph(...line),
      block,
      paragraph(tag),
    ]);
  });

  it("doesn't add blank lines for empty text", () => {
    expect(
      wrapLooseText([{ text: 'loose' }, block, { text: '' }, block])
    ).toEqual([paragraph({ text: 'loose' }), block, block]);
  });
});
