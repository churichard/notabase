import { Editor, Element, Transforms } from 'slate';
import { ElementType } from 'types/slate';

/**
 * Pastes into code blocks as plain text, so that the pasted lines stay in the
 * same code block
 */
const withCodeBlocks = (editor: Editor) => {
  const { insertData } = editor;

  editor.insertData = (data) => {
    const text = data.getData('text/plain');
    const isInsideCodeBlock =
      !!editor.selection &&
      !!Editor.above(editor, {
        match: (n) => Element.isElement(n) && n.type === ElementType.CodeBlock,
      });

    if (text && isInsideCodeBlock) {
      // editor.insertText would turn URLs into links
      Transforms.insertText(editor, text.replace(/\r\n?/g, '\n'));
      return;
    }

    insertData(data);
  };

  return editor;
};

export default withCodeBlocks;
