import { render } from '@testing-library/react';
import { Descendant, createEditor } from 'slate';
import { Editable, Slate, withReact } from 'slate-react';
import PublishEditorElement from 'components/publish/elements/PublishEditorElement';
import { ElementType } from 'types/slate';

describe('PublishEditorElement', () => {
  it("doesn't show the saved text of a leftover block reference", () => {
    const value = [
      { id: '1', type: ElementType.Paragraph, children: [{ text: 'Public' }] },
      {
        id: '2',
        type: 'block-reference',
        blockId: '3',
        children: [{ text: 'Private' }],
      },
    ] as Descendant[];

    const { container } = render(
      <Slate editor={withReact(createEditor())} initialValue={value}>
        <Editable renderElement={PublishEditorElement} readOnly />
      </Slate>
    );

    expect(container).toHaveTextContent('Public');
    expect(container).not.toHaveTextContent('Private');
  });
});
