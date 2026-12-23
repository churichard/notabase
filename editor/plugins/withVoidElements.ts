import { Editor } from 'slate';
import { isVoidElement } from 'editor/nodes';

const withVoidElements = (editor: Editor) => {
  const { isVoid } = editor;

  editor.isVoid = (element) => isVoidElement(element) || isVoid(element);

  return editor;
};

export default withVoidElements;
