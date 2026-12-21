import { render } from '@testing-library/react';
import { createEditor, Descendant } from 'slate';
import { Editable, ReactEditor, Slate, withReact } from 'slate-react';
import ReadOnlyEditor from 'components/editor/ReadOnlyEditor';
import { EditorElementProps } from 'components/editor/elements/EditorElement';
import { EditorLeafProps } from 'components/editor/elements/EditorLeaf';
import { ElementType } from 'types/slate';

const renderElement = ({ attributes, children }: EditorElementProps) => (
  <div {...attributes}>{children}</div>
);
const renderLeaf = ({ attributes, children }: EditorLeafProps) => (
  <span {...attributes}>{children}</span>
);

describe('ReadOnlyEditor', () => {
  it("doesn't change the paths of nodes that another editor renders", () => {
    const value: Descendant[] = [
      { id: '1', type: ElementType.Paragraph, children: [{ text: '' }] },
      { id: '2', type: ElementType.Paragraph, children: [{ text: 'Shared' }] },
    ];
    const sharedNode = value[1];
    const editor = withReact(createEditor());

    // A note editor, then a block reference to its second paragraph that
    // renders the same node object, as the block reference element does
    render(
      <>
        <Slate editor={editor} initialValue={value}>
          <Editable renderElement={renderElement} renderLeaf={renderLeaf} />
        </Slate>
        <ReadOnlyEditor
          value={[sharedNode]}
          renderElement={renderElement}
          renderLeaf={renderLeaf}
        />
      </>
    );

    expect(ReactEditor.findPath(editor, sharedNode)).toEqual([1]);
  });
});
