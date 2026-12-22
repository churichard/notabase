import { Editor, Element } from 'slate';
import { ElementType } from 'types/slate';
import handleBlockShortcuts from './handleBlockShortcuts';
import handleInlineShortcuts from './handleInlineShortcuts';

// Add auto-markdown formatting shortcuts
const withAutoMarkdown = (editor: Editor) => {
  const { insertText, insertData } = editor;

  editor.insertText = (text) => {
    const handled = handleAutoMarkdown(editor, text);
    if (!handled) {
      insertText(text);
    }
  };

  editor.insertData = (data) => {
    const text = data.getData('text/plain');
    // Pasted lines become separate blocks, which shortcuts can't handle
    const isSingleLine = !!text && !/[\r\n]/.test(text);
    const handled = isSingleLine && handleAutoMarkdown(editor, text);
    if (!handled) {
      insertData(data);
    }
  };

  return editor;
};

const handleAutoMarkdown = (editor: Editor, text: string) => {
  // Don't handle auto markdown shortcuts in code blocks
  const inCodeBlock = Editor.above(editor, {
    match: (n) =>
      !Editor.isEditor(n) &&
      Element.isElement(n) &&
      n.type === ElementType.CodeBlock,
  });

  if (inCodeBlock) {
    return;
  }

  // Handle shortcuts at the beginning of a line
  const blockHandled = handleBlockShortcuts(editor, text);
  if (blockHandled) {
    return blockHandled;
  }

  // Handle inline shortcuts
  const inlineHandled = handleInlineShortcuts(editor, text);
  return inlineHandled;
};

export default withAutoMarkdown;
