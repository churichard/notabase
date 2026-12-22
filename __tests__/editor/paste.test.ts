import { waitFor } from '@testing-library/react';
import { Descendant, Editor, Element, Text, Transforms } from 'slate';
import createNotabaseEditor from 'editor/createEditor';
import insertPlainText from 'editor/insertPlainText';
import { store } from 'lib/store';
import { ElementType } from 'types/slate';
import notes from '__fixtures__/notes';

type TestNode = { type?: ElementType; text?: string; children?: TestNode[] };

const element = (type: ElementType, ...children: Array<TestNode | string>) => ({
  id: `${type}-id`,
  type,
  children: children.map((child) =>
    typeof child === 'string' ? { text: child } : child
  ),
});
const p = (text: string) => element(ElementType.Paragraph, text);
const li = (text: string) => element(ElementType.ListItem, text);
const code = (text: string) => element(ElementType.CodeBlock, text);
const ul = (...children: TestNode[]) =>
  element(ElementType.BulletedList, ...children);
const ol = (...children: TestNode[]) =>
  element(ElementType.NumberedList, ...children);

/** Drops ids, which are random for pasted nodes. */
const withoutIds = (nodes: Array<Descendant | TestNode>): unknown[] =>
  nodes.map((node) => {
    if (Text.isText(node)) return node;
    const { type, children } = node as Element;
    return { type, children: withoutIds(children) };
  });

const createEditorWith = (
  children: TestNode[],
  cursor: { path: number[]; offset: number }
) => {
  const editor = createNotabaseEditor();
  editor.children = children as Descendant[];
  Transforms.select(editor, cursor);
  return editor;
};

const paste = (editor: Editor, data: Record<string, string>) =>
  editor.insertData({
    getData: (type: string) => data[type] ?? '',
    types: Object.keys(data),
    files: [],
  } as unknown as DataTransfer);

const pasteHtml = (editor: Editor, html: string) =>
  paste(editor, { 'text/html': html });

/** Pastes nodes that were copied from a note. */
const pasteNodes = (editor: Editor, nodes: TestNode[]) =>
  paste(editor, {
    'application/x-slate-fragment': btoa(
      encodeURIComponent(JSON.stringify(nodes))
    ),
    'text/html': '<span></span>',
  });

const expectContent = (editor: Editor, expected: TestNode[]) =>
  expect(withoutIds(editor.children)).toEqual(withoutIds(expected));

const emptyNote = () => createEditorWith([p('')], { path: [0, 0], offset: 0 });

describe('pasting lists', () => {
  it('keeps bulleted and numbered lists', () => {
    const editor = emptyNote();
    pasteHtml(
      editor,
      '<p>Intro</p><ul><li>One</li><li>Two</li></ul><ol><li>Three</li></ol>'
    );
    expectContent(editor, [
      p('Intro'),
      ul(li('One'), li('Two')),
      ol(li('Three')),
    ]);
  });

  it('keeps nested lists and the text above them', () => {
    const editor = emptyNote();
    pasteHtml(
      editor,
      `<ol>
        <li>
          <p>Coding</p>
          <ul>
            <li>Book A</li>
            <li>Book B</li>
          </ul>
        </li>
        <li>Play
          <ul><li><p>Book C</p></li></ul>
        </li>
      </ol>`
    );
    expectContent(editor, [
      ol(
        li('Coding'),
        ul(li('Book A'), li('Book B')),
        li('Play'),
        ul(li('Book C'))
      ),
    ]);
  });

  it('keeps lists nested directly inside of a list', () => {
    const editor = emptyNote();
    pasteHtml(editor, '<ul><li>One</li><ul><li>Two</li></ul></ul>');
    expectContent(editor, [ul(li('One'), ul(li('Two')))]);
  });

  it('puts the paragraphs of a list item on separate lines', () => {
    const editor = emptyNote();
    pasteHtml(editor, '<ul><li><p>One</p><p>Two</p></li></ul>');
    expectContent(editor, [ul(li('One\nTwo'))]);
  });

  it('does not merge a list into the text before it', () => {
    const editor = createEditorWith([p('Text')], { path: [0, 0], offset: 4 });
    pasteHtml(editor, '<ul><li>One</li><li>Two</li></ul>');
    expectContent(editor, [p('Text'), ul(li('One'), li('Two'))]);
  });

  it('keeps a list that was copied from a note', () => {
    const editor = createEditorWith([p('Text')], { path: [0, 0], offset: 4 });
    pasteNodes(editor, [ul(li('One'), li('Two'))]);
    expectContent(editor, [p('Text'), ul(li('One'), li('Two'))]);
  });

  it('merges a single list item into the surrounding text', () => {
    const editor = createEditorWith([p('ab')], { path: [0, 0], offset: 1 });
    pasteNodes(editor, [ul(li('One'))]);
    expectContent(editor, [p('aOneb')]);
  });

  it('adds the items to the list that the cursor is in', () => {
    const editor = createEditorWith([ul(li('One'), li(''))], {
      path: [0, 1, 0],
      offset: 0,
    });
    pasteNodes(editor, [ul(ul(li('Two'), li('Three')))]);
    expectContent(editor, [ul(li('One'), li('Two'), li('Three'))]);
  });
});

describe('pasting line breaks', () => {
  it.each<[string, string, TestNode[]]>([
    ['a <br>', '<p>a<br>b</p>', [p('a\nb')]],
    ['a <br> before a source newline', '<p>a<br>\n  b</p>', [p('a\nb')]],
    ['a blank line', '<p>a<br><br>b</p>', [p('a\n\nb')]],
    ['a <br> without a block', 'a<br>b', [p('a\nb')]],
    ['a <br> in inline elements', '<p><span>a<br></span>b</p>', [p('a\nb')]],
    ['lines in <div>s', '<div>a</div><div>b</div>', [p('a'), p('b')]],
    [
      'a blank line between <div>s',
      '<div>a</div><div><br></div><div>b</div>',
      [p('a'), p(''), p('b')],
    ],
    [
      'text before a <div>',
      'a<div>b</div><div>c</div>',
      [p('a'), p('b'), p('c')],
    ],
    ['a <br> in a list item', '<ul><li>a<br>b</li></ul>', [ul(li('a\nb'))]],
    ['newlines in code', '<pre>a<br><i></i>b\nc</pre>', [code('a\nb\nc')]],
    [
      'newlines that the style makes visible',
      '<span style="white-space: pre-wrap;">a\nb</span>',
      [p('a\nb')],
    ],
  ])('keeps %s', (_, html, expected) => {
    const editor = emptyNote();
    pasteHtml(editor, html);
    expectContent(editor, expected);
  });

  it('keeps newlines between highlighted lines of code', () => {
    const editor = emptyNote();
    pasteHtml(
      editor,
      '<pre><code><span>a</span>\n<span>  b</span></code></pre>'
    );
    expectContent(editor, [code('a\n  b')]);
  });

  it.each<[string, string, TestNode[]]>([
    ['a <br> at the end of a block', '<p>a<br></p><p>b</p>', [p('a'), p('b')]],
    ['a <br> between blocks', '<p>a</p><br><p>b</p>', [p('a'), p('b')]],
    [
      'a <br> before a list',
      '<p>a</p><br><ul><li>b</li></ul>',
      [p('a'), ul(li('b'))],
    ],
    ['an empty <div>', '<p>a</p><div> </div><p>b</p>', [p('a'), p('b')]],
    [
      'wrapped source lines',
      '<p>\n  a\n\tb\n</p>\n<p>c</p>',
      [p('a b'), p('c')],
    ],
    [
      'wrapped lines between elements',
      '<p><i></i><span>a</span>\n<span>b</span></p>',
      [p('a b')],
    ],
  ])('does not add a line break for %s', (_, html, expected) => {
    const editor = emptyNote();
    pasteHtml(editor, html);
    expectContent(editor, expected);
  });

  it('keeps the text of a <div> in a link', () => {
    const editor = emptyNote();
    pasteHtml(
      editor,
      '<p>a <a href="https://example.com"><div>b</div></a></p>'
    );
    expect(Editor.string(editor, [])).toBe('a b');
  });

  it('merges a single <div> into the surrounding text', () => {
    const editor = createEditorWith([p('ab')], { path: [0, 0], offset: 1 });
    pasteHtml(editor, '<div>One</div>');
    expectContent(editor, [p('aOneb')]);
  });

  // From https://github.com/churichard/notabase/issues/1645
  it('keeps nested lists from LibreOffice', () => {
    const editor = emptyNote();
    pasteHtml(
      editor,
      `<ol>
\t<li><p><span>Push-Ups: 30
\tseconds</span></p>
\t<ul>
\t\t<li><p>Modified if
\t\tnecessary</p></li>
\t\t<li><p>Rest</p></li>
\t</ul>
\t</li>
</ol>
<p><br/>

</p>`
    );
    expectContent(editor, [
      ol(
        li('Push-Ups: 30 seconds'),
        ul(li('Modified if necessary'), li('Rest'))
      ),
      p(''),
    ]);
  });
});

describe('pasting Markdown', () => {
  /** Pastes text and waits for the Markdown parser to load. */
  const pasteText = async (editor: Editor, text: string) => {
    paste(editor, { 'text/plain': text });
    await waitFor(() =>
      expect(Editor.string(editor, [], { voids: true })).not.toBe('')
    );
  };

  // From https://github.com/churichard/notabase/issues/1645
  it('formats headings and lists', async () => {
    const editor = emptyNote();
    await pasteText(
      editor,
      '1. **Coding:**\n- Book A\n- Book B\n2. **Play:**\n- Book C'
    );
    const bold = (text: string) => ({
      ...li(''),
      children: [{ text, bold: true }],
    });
    expectContent(editor, [
      ol(
        bold('Coding:'),
        ul(li('Book A'), li('Book B')),
        bold('Play:'),
        ul(li('Book C'))
      ),
    ]);
  });

  it.each([
    ['two spaces', '\n  - a\n  - b\n    - c\n'],
    ['four spaces', '    - a\n    - b\n      - c'],
    ['tabs', '\t- a\n\t- b\n\t\t- c'],
  ])('ignores indentation that every line has: %s', async (_, text) => {
    const editor = emptyNote();
    await pasteText(editor, text);
    expectContent(editor, [ul(li('a'), li('b'), ul(li('c')))]);
  });

  it('links to existing notes without creating new ones', async () => {
    store.getState().setNotes(notes);
    const note = Object.values(notes)[0];
    const editor = emptyNote();
    await pasteText(editor, `- [[${note.title}]]\n- [[Unknown note]]`);

    expect(editor.children).toMatchObject([
      {
        children: [
          {
            children: [
              { text: '' },
              { type: ElementType.NoteLink, noteId: note.id },
              { text: '' },
            ],
          },
          { children: [{ text: '[[Unknown note]]' }] },
        ],
      },
    ]);
    expect(Object.keys(store.getState().notes)).toHaveLength(
      Object.keys(notes).length
    );
  });

  it.each(['[[Folder/Missing]]', '[[Missing|Missing]]', '[[a/Missing|Text]]'])(
    'keeps the text of a link to a missing note: %s',
    async (link) => {
      const editor = emptyNote();
      await pasteText(editor, `- ${link}\n- **${link}**`);
      expect(editor.children).toMatchObject([
        {
          children: [
            { children: [{ text: link }] },
            { children: [{ text: link, bold: true }] },
          ],
        },
      ]);
    }
  );

  it('pastes where the cursor was, even if text is typed after', async () => {
    const editor = createEditorWith([p('Before'), p('After')], {
      path: [0, 0],
      offset: 6,
    });
    paste(editor, { 'text/plain': '- a\n- b' });
    Transforms.insertText(editor, '!', { at: { path: [1, 0], offset: 5 } });
    await waitFor(() => expect(editor.children).toHaveLength(3));
    expectContent(editor, [p('Before'), ul(li('a'), li('b')), p('After!')]);
  });

  it('does not format Markdown in a code block', () => {
    const editor = createEditorWith([code('')], { path: [0, 0], offset: 0 });
    paste(editor, { 'text/plain': '- a\n- b' });
    expectContent(editor, [code('- a\n- b')]);
  });
});

describe('pasting into a code block', () => {
  it('keeps the lines in the same code block', () => {
    const editor = createEditorWith([code('')], { path: [0, 0], offset: 0 });
    paste(editor, { 'text/plain': 'if (a) {\r\n  b();\r\n}' });
    expectContent(editor, [code('if (a) {\n  b();\n}')]);
  });

  it('uses the plain text when the code was copied with formatting', () => {
    const editor = createEditorWith([code('')], { path: [0, 0], offset: 0 });
    paste(editor, {
      'text/plain': 'a\nb',
      'text/html': '<div><div>a</div><div>b</div></div>',
    });
    expectContent(editor, [code('a\nb')]);
  });

  it('replaces the selected code', () => {
    const editor = createEditorWith(
      [element(ElementType.CodeBlock, 'one two')],
      { path: [0, 0], offset: 0 }
    );
    Transforms.setSelection(editor, { focus: { path: [0, 0], offset: 3 } });
    paste(editor, { 'text/plain': 'a\nb' });
    expectContent(editor, [code('a\nb two')]);
  });

  it('still splits lines outside of a code block', () => {
    const editor = emptyNote();
    paste(editor, { 'text/plain': 'a\nb' });
    expectContent(editor, [p('a'), p('b')]);
  });
});

describe('insertPlainText', () => {
  const insert = (editor: Editor, text: string) =>
    insertPlainText(editor, {
      getData: (type: string) => (type === 'text/plain' ? text : ''),
    } as unknown as DataTransfer);

  it.each([
    ['Markdown on one line', '1. **a**', [p('1. **a**')]],
    ['Markdown on several lines', '- a\r\n- **b**', [p('- a'), p('- **b**')]],
    ['URLs', 'https://example.com', [p('https://example.com')]],
  ])('does not format %s', (_, text, expected) => {
    const editor = emptyNote();
    insert(editor, text);
    expectContent(editor, expected);
  });

  it('keeps lines in the same code block', () => {
    const editor = createEditorWith([code('')], { path: [0, 0], offset: 0 });
    insert(editor, 'a\r\nb');
    expectContent(editor, [code('a\nb')]);
  });
});
