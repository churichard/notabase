import { Descendant, Editor, Transforms } from 'slate';
import { toast } from 'react-toastify';
import isMarkdown from 'editor/isMarkdown';
import { normalizeInlineImages } from 'editor/normalizeInlineImages';
import { store } from 'lib/store';
import { ElementType } from 'types/slate';
import { caseInsensitiveStringEqual } from 'utils/string';
import { createNodeId } from './withNodeId';

/**
 * Formats Markdown when several lines of it are pasted. Single lines are handled
 * by withAutoMarkdown.
 */
const withMarkdown = (editor: Editor) => {
  const { insertData } = editor;

  editor.insertData = (data) => {
    const text = removeIndentation(data.getData('text/plain'));
    const isPlainText =
      !data.types.includes('text/html') &&
      !data.types.includes('application/x-slate-fragment') &&
      data.files.length === 0;

    if (
      editor.selection &&
      isPlainText &&
      text.includes('\n') &&
      isMarkdown(text)
    ) {
      insertMarkdown(editor, text);
      return;
    }

    insertData(data);
  };

  return editor;
};

/**
 * Removes the indentation that every line has, since Markdown treats indented
 * text as code, and the blank lines around the text.
 */
const removeIndentation = (text: string): string => {
  const lines = text
    .replace(/\r\n?/g, '\n')
    .replace(/^\s*\n/, '')
    .trimEnd()
    .split('\n');

  let indentation = Infinity;
  for (const line of lines) {
    if (line.trim()) {
      indentation = Math.min(
        indentation,
        line.length - line.trimStart().length
      );
    }
  }

  return lines.map((line) => line.slice(indentation)).join('\n');
};

const insertMarkdown = async (editor: Editor, markdown: string) => {
  // Loading the parser takes a moment, and the note can be edited in the meantime
  const rangeRef = editor.selection
    ? Editor.rangeRef(editor, editor.selection)
    : null;

  const nodes = await parseNodes(markdown);
  const images = await normalizeInlineImages(nodes).catch(() => null);
  const range = rangeRef?.unref();

  if (!images) {
    toast.error('The pasted image could not be uploaded. Please try again.');
    return;
  }
  if (images.numOfStrippedImages > 0) {
    toast.warn(
      'Embedded images were removed. Image uploads are only available on the Pro plan.'
    );
  }

  Transforms.select(editor, range ?? Editor.end(editor, []));
  Transforms.insertFragment(editor, images.content);
};

const parseNodes = async (markdown: string): Promise<Descendant[]> => {
  try {
    const { default: parseMarkdown } = await import('utils/parseMarkdown');
    // Links to missing notes are kept as text, so that pasting doesn't create notes
    return parseMarkdown(markdown, { getNoteId });
  } catch {
    // The parser couldn't be loaded, so paste the text without formatting it
    return markdown.split('\n').map((line) => ({
      id: createNodeId(),
      type: ElementType.Paragraph,
      children: [{ text: line }],
    }));
  }
};

const getNoteId = (noteTitle: string): string | undefined =>
  Object.values(store.getState().notes).find((note) =>
    caseInsensitiveStringEqual(note.title, noteTitle)
  )?.id;

export default withMarkdown;
