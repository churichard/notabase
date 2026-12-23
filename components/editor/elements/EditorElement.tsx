import { Transforms } from 'slate';
import {
  ReactEditor,
  type RenderElementProps,
  useFocused,
  useReadOnly,
  useSelected,
  useSlateStatic,
} from 'slate-react';
import classNames from 'classnames';
import { isVoidElement } from 'editor/nodes';
import { ElementType } from 'types/slate';
import NoteElement from './NoteElement';

export type EditorElementProps = { className?: string } & RenderElementProps;

/** Renders an element inside of a Slate editor. */
export default function EditorElement(props: EditorElementProps) {
  const { element } = props;

  if (element.type === ElementType.CheckListItem) {
    return <EditorCheckListItem {...props} />;
  }
  if (isVoidElement(element)) {
    return <EditorVoidElement {...props} />;
  }
  return <NoteElement {...props} />;
}

function EditorVoidElement(props: EditorElementProps) {
  const isSelected = useSelected();
  const isFocused = useFocused();
  return (
    <NoteElement
      {...props}
      // The editor selects these as a whole
      className={classNames('select-none', props.className)}
      isSelected={isSelected && isFocused}
    />
  );
}

function EditorCheckListItem(props: EditorElementProps) {
  const { element } = props;
  const editor = useSlateStatic();
  const readOnly = useReadOnly();

  const onCheckedChange = (checked: boolean) => {
    try {
      const path = ReactEditor.findPath(editor, element);
      Transforms.setNodes(editor, { checked }, { at: path });
    } catch (e) {
      const message = e instanceof Error ? e.message : e;
      console.error(
        `There was an error updating the checklist item: ${message}`
      );
    }
  };

  return (
    <NoteElement
      {...props}
      onCheckedChange={readOnly ? undefined : onCheckedChange}
    />
  );
}
