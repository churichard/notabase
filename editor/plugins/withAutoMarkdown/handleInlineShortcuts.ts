import { Editor, Range, Point, Transforms } from 'slate';
import { v4 as uuidv4 } from 'uuid';
import { toast } from 'react-toastify';
import { ElementType, Mark } from 'types/slate';
import { isMark } from 'editor/formatting';
import { store } from 'lib/store';
import upsertNote from 'lib/api/upsertNote';
import { caseInsensitiveStringEqual } from 'utils/string';
import { MAX_NUM_OF_BASIC_NOTES, PlanId } from 'constants/pricing';
import { deleteText } from 'editor/transforms';
import handleMark from './handleMark';
import handleExternalLink from './handleExternalLink';
import handleNoteLink from './handleNoteLink';
import handleCustomNoteLink from './handleCustomNoteLink';
import handleTag from './handleTag';

enum CustomInlineShortcuts {
  CustomNoteLink = 'custom-note-link',
}

const INLINE_SHORTCUTS: Array<{
  match: RegExp;
  type:
    | Mark
    | CustomInlineShortcuts
    | ElementType.ExternalLink
    | ElementType.NoteLink
    | ElementType.Tag;
}> = [
  { match: /(?:^|\s)(\*\*)([^*]+)(\*\*)/, type: Mark.Bold },
  { match: /(?:^|\s)(__)([^_]+)(__)/, type: Mark.Bold },
  { match: /(?:^|\s)(\*)([^*]+)(\*)/, type: Mark.Italic },
  { match: /(?:^|\s)(_)([^_]+)(_)/, type: Mark.Italic },
  { match: /(?:^|\s)(`)([^`]+)(`)/, type: Mark.Code },
  { match: /(?:^|\s)(~~)([^~]+)(~~)/, type: Mark.Strikethrough },
  {
    match: /(?:^|\s)(\[)(.+)(\]\(\[\[)(.+)(\]\]\))/,
    type: CustomInlineShortcuts.CustomNoteLink,
  },
  { match: /(?:^|\s)(\[)(.+)(\]\()(.+)(\))/, type: ElementType.ExternalLink },
  {
    match: /(?:^|\s)(\[\[)(.+)(\]\])/,
    type: ElementType.NoteLink,
  },
  {
    match: /(?:^|\s)(#[^\s]+)(\s)/,
    type: ElementType.Tag,
  },
];

// Handle inline shortcuts
const handleInlineShortcuts = (editor: Editor, text: string): boolean => {
  if (!editor.selection || !Range.isCollapsed(editor.selection)) {
    return false;
  }

  for (const shortcut of INLINE_SHORTCUTS) {
    const { match, type } = shortcut;

    const selectionAnchor = editor.selection.anchor;
    const elementStart = Editor.start(editor, selectionAnchor.path);
    const elementRange = { anchor: selectionAnchor, focus: elementStart };
    const elementText = Editor.string(editor, elementRange) + text;
    const result = elementText.match(match);

    if (!result || result.index === undefined) {
      continue;
    }

    const wholeMatch = result[0];
    const endOfMatchOffset = result.index + wholeMatch.length - text.length; // Make sure to subtract text length since it's not in the editor
    const endOfMatchPoint: Point = {
      offset: endOfMatchOffset,
      path: selectionAnchor.path,
    };

    // Continue if the match does not end at the current selection
    // Ensures that we only just triggered the auto markdown with the text we inserted
    if (endOfMatchOffset !== editor.selection.anchor.offset) {
      continue;
    }

    let handled = false;
    if (isMark(type)) {
      handled = handleMark(editor, type, result, endOfMatchPoint, text);
    } else if (type === ElementType.ExternalLink) {
      handled = handleExternalLink(editor, result, endOfMatchPoint, text);
    } else if (type === ElementType.NoteLink) {
      handled = handleNoteLink(editor, result, endOfMatchPoint, text);
    } else if (type === CustomInlineShortcuts.CustomNoteLink) {
      handled = handleCustomNoteLink(editor, result, endOfMatchPoint, text);
    } else if (type === ElementType.Tag) {
      handled = handleTag(editor, result, endOfMatchPoint, text);
    }

    if (handled) {
      return handled;
    }
  }

  return false;
};

// If the normalized note title exists, then returns the existing note id.
// Otherwise, creates a new note id.
export const getOrCreateNoteId = (noteTitle: string): string | null => {
  let noteId;

  const notes = store.getState().notes;
  const notesArr = Object.values(notes);
  const matchingNote = notesArr.find((note) =>
    caseInsensitiveStringEqual(note.title, noteTitle)
  );

  if (matchingNote) {
    noteId = matchingNote.id;
  } else {
    const billingDetails = store.getState().billingDetails;
    if (
      billingDetails.planId === PlanId.Basic &&
      notesArr.length >= MAX_NUM_OF_BASIC_NOTES
    ) {
      toast.error(
        `You have reached your ${MAX_NUM_OF_BASIC_NOTES} note limit. New notes will not be created or linked. For unlimited notes, please upgrade to the Pro plan.`
      );
      return null;
    }
    noteId = uuidv4();
    upsertNote({ id: noteId, title: noteTitle });
  }

  return noteId;
};

type MarkupLengths = { startMark: number; text: number; endMark: number };

// Inserts the text that triggered the shortcut, deletes the beginning and ending
// markup, and returns the range of the text in the middle
export const deleteMarkup = (
  editor: Editor,
  endOfMatchPoint: Point,
  textToInsert: string,
  lengths: MarkupLengths
): Range => {
  // The text can have more than the ending mark in it if it was pasted, so it
  // needs to be in the editor before the marks are deleted
  Transforms.insertText(editor, textToInsert);

  const { path } = endOfMatchPoint;
  const textEnd =
    endOfMatchPoint.offset + textToInsert.length - lengths.endMark;
  const textStart = textEnd - lengths.text;

  deleteText(editor, path, textEnd + lengths.endMark, lengths.endMark);
  deleteText(editor, path, textStart, lengths.startMark);

  // Return range of the text to format
  return {
    anchor: { path, offset: textEnd - lengths.startMark },
    focus: { path, offset: textStart - lengths.startMark },
  };
};

export default handleInlineShortcuts;
