import { Descendant, Editor } from 'slate';
import createNotabaseEditor from 'editor/createEditor';
import wrapLooseText from 'editor/wrapLooseText';

// Map from note id to slate editor
let activeEditors: Record<string, Editor> = {};

// Ids of the notes whose editors are on the page
const openNoteIds = new Set<string>();

let listeners: Array<() => void> = [];

export const activeEditorsStore = {
  getActiveEditor(noteId: string) {
    return activeEditors[noteId];
  },
  addActiveEditor(noteId: string) {
    if (activeEditors[noteId]) {
      return;
    }
    activeEditors = { ...activeEditors, [noteId]: createNotabaseEditor() };
    emitChange();
  },
  /** Marks the note's editor as on the page until the returned function is called */
  markAsOpen(noteId: string) {
    openNoteIds.add(noteId);
    return () => {
      openNoteIds.delete(noteId);
    };
  },
  /**
   * Whether the note's editor is on the page. The store's openNoteIds can't tell,
   * because it keeps the last open notes on pages that don't show any notes.
   */
  isOpen(noteId: string) {
    return openNoteIds.has(noteId);
  },
  subscribe(listener: () => void) {
    listeners = [...listeners, listener];
    return () => {
      listeners = listeners.filter((l) => l !== listener);
    };
  },
  getSnapshot() {
    return activeEditors;
  },
};

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

/**
 * Returns the note's editor if the note is open, or a new editor with the given
 * content. Editors outlive their note being closed, so the editor of a closed
 * note can have outdated content.
 */
export function getActiveOrTempEditor(noteId: string, content: Descendant[]) {
  if (activeEditorsStore.isOpen(noteId)) {
    return activeEditorsStore.getActiveEditor(noteId);
  }
  const editor = createNotabaseEditor();
  editor.children = wrapLooseText(content);
  return editor;
}

export default activeEditorsStore;
