import { Descendant, Editor, Transforms } from 'slate';
import createNotabaseEditor from 'editor/createEditor';
import { store } from 'lib/store';
import notes from '__fixtures__/notes';
import { ElementType } from 'types/slate';

const NOTE = Object.values(notes)[0];

const createEditorWithText = (text: string) => {
  const editor = createNotabaseEditor();
  editor.children = [
    { id: 'block', type: ElementType.Paragraph, children: [{ text }] },
  ] as Descendant[];
  Transforms.select(editor, { path: [0, 0], offset: text.length });
  return editor;
};

const typeText = (text: string) => {
  const editor = createEditorWithText('');
  for (const char of text) editor.insertText(char);
  return editor;
};

const pasteText = (text: string, existingText = '') => {
  const editor = createEditorWithText(existingText);
  editor.insertData({
    getData: (type: string) => (type === 'text/plain' ? text : ''),
    types: ['text/plain'],
    files: [],
  } as unknown as DataTransfer);
  return editor;
};

/** The children of the only block in the editor. */
const getInlines = (editor: Editor) => {
  expect(editor.children).toHaveLength(1);
  return (editor.children[0] as { children: Descendant[] }).children;
};

const link = {
  type: ElementType.ExternalLink,
  url: 'https://example.com',
  children: [{ text: 'site' }],
};
const noteLink = {
  type: ElementType.NoteLink,
  noteId: NOTE.id,
  noteTitle: NOTE.title,
};
const tag = {
  type: ElementType.Tag,
  name: 'tag',
  children: [{ text: '#tag' }],
};

const SHORTCUTS: Array<[string, unknown[]]> = [
  ['1) **bold**', [{ text: '1) ' }, { text: 'bold', bold: true }]],
  ['a __bold__', [{ text: 'a ' }, { text: 'bold', bold: true }]],
  ['a *it*', [{ text: 'a ' }, { text: 'it', italic: true }]],
  ['a _it_', [{ text: 'a ' }, { text: 'it', italic: true }]],
  ['a `code`', [{ text: 'a ' }, { text: 'code', code: true }]],
  ['a ~~gone~~', [{ text: 'a ' }, { text: 'gone', strikethrough: true }]],
  ['a [site](https://example.com)', [{ text: 'a ' }, link, { text: '' }]],
  [
    `a [[${NOTE.title}]]`,
    [
      { text: 'a ' },
      { ...noteLink, children: [{ text: NOTE.title }] },
      { text: '' },
    ],
  ],
  [
    `a [custom]([[${NOTE.title}]])`,
    [
      { text: 'a ' },
      { ...noteLink, customText: 'custom', children: [{ text: 'custom' }] },
      { text: '' },
    ],
  ],
  ['a #tag ', [{ text: 'a ' }, tag, { text: ' ' }]],
];

describe('inline shortcuts', () => {
  beforeEach(() => store.getState().setNotes(notes));

  it.each(SHORTCUTS)('formats %p when it is typed', (text, expected) => {
    expect(getInlines(typeText(text))).toMatchObject(expected);
  });

  it.each(SHORTCUTS)('formats %p when it is pasted', (text, expected) => {
    expect(getInlines(pasteText(text))).toMatchObject(expected);
  });

  it('keeps the text around pasted shortcuts', () => {
    expect(getInlines(pasteText('1. **Heading:**', 'Before '))).toMatchObject([
      { text: 'Before 1. ' },
      { text: 'Heading:', bold: true },
    ]);
  });

  it('keeps every line when the last one ends with a shortcut', () => {
    const editor = pasteText('One\nand _two_');
    expect(editor.children).toMatchObject([
      { children: [{ text: 'One' }] },
      { children: [{ text: 'and _two_' }] },
    ]);
  });

  it('leaves text in double parentheses as text', () => {
    expect(getInlines(typeText('((some-block-id))'))).toMatchObject([
      { text: '((some-block-id))' },
    ]);
  });
});
