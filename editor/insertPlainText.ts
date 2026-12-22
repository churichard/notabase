import { Editor, Transforms } from 'slate';
import { ElementType } from 'types/slate';
import { isElementActive } from './formatting';

/**
 * Inserts pasted text as it is, without turning Markdown or URLs in it into
 * formatting
 */
export default function insertPlainText(editor: Editor, data: DataTransfer) {
  const text = data.getData('text/plain').replace(/\r\n?/g, '\n');

  if (text.includes('\n') && !isElementActive(editor, ElementType.CodeBlock)) {
    // Inserts each line as a separate block
    editor.insertTextData(data);
  } else {
    // editor.insertText would run the Markdown shortcuts
    Transforms.insertText(editor, text);
  }
}
