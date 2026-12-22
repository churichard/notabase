import { createEditor, Descendant, Node } from 'slate';
import withAutoMarkdown from 'editor/plugins/withAutoMarkdown';
import { store } from 'lib/store';
import notes from '__fixtures__/notes';
import { ElementType } from 'types/slate';

const typeInto = (existingText: string, typedText: string) => {
  const editor = withAutoMarkdown(createEditor());
  editor.children = [
    {
      id: 'block',
      type: ElementType.Paragraph,
      children: [{ text: existingText }],
    },
  ] as Descendant[];
  const point = { path: [0, 0], offset: existingText.length };
  editor.selection = { anchor: point, focus: point };
  editor.insertText(typedText);
  return editor;
};

describe('inline shortcuts', () => {
  beforeEach(() => store.getState().setNotes(notes));

  it('leaves text in double parentheses as text', () => {
    const editor = typeInto('((some-block-id)', ')');

    expect(editor.children).toHaveLength(1);
    expect(editor.children[0]).toMatchObject({ type: ElementType.Paragraph });
    expect(Node.string(editor)).toBe('((some-block-id))');
  });
});
