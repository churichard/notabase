import { memo, useEffect, useMemo, useRef, type JSX } from 'react';
import { createEditor, Descendant, Editor } from 'slate';
import { Editable, Slate, withReact } from 'slate-react';
import withVoidElements from 'editor/plugins/withVoidElements';
import withLinks from 'editor/plugins/withLinks';
import withTags from 'editor/plugins/withTags';
import { EditorElementProps } from './elements/EditorElement';
import { EditorLeafProps } from './elements/EditorLeaf';

type Props = {
  value: Descendant[];
  renderElement: (props: EditorElementProps) => JSX.Element;
  renderLeaf: (props: EditorLeafProps) => JSX.Element;
};

function ReadOnlyEditor(props: Props) {
  const { renderElement, renderLeaf } = props;

  // slate-react tracks each node's path and DOM element in global WeakMaps
  // keyed by node object. The value often holds nodes that a note editor is
  // also rendering (the store keeps that editor's children), so rendering the
  // same objects here would point them at this editor's paths, and the note
  // editor would then map the cursor to the wrong block. A copy keeps them
  // apart.
  const value = useMemo(
    () => JSON.parse(JSON.stringify(props.value)) as Descendant[],
    [props.value]
  );

  const editorRef = useRef<Editor>(undefined);
  if (!editorRef.current) {
    editorRef.current = withVoidElements(
      withTags(withLinks(withReact(createEditor())))
    );
  }
  const editor = editorRef.current;

  useEffect(() => {
    editor.children = value;
  }, [editor, value]);

  return (
    <Slate
      editor={editor}
      initialValue={value}
      onChange={() => {
        /* Do nothing, this is a read only editor */
      }}
    >
      <div contentEditable={false}>
        <Editable
          className="pointer-events-none"
          renderElement={renderElement}
          renderLeaf={renderLeaf}
          readOnly
        />
      </div>
    </Slate>
  );
}

export default memo(ReadOnlyEditor);
