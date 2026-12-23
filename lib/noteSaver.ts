import { useCallback, useSyncExternalStore } from 'react';
import { toast } from 'react-toastify';
import type { Descendant } from 'slate';
import updateBacklinks from 'editor/backlinks/updateBacklinks';
import isTemporaryError from 'lib/api/isTemporaryError';
import updateNote, { type NoteUpdate } from 'lib/api/updateNote';
import {
  INLINE_IMAGE_DB_ERROR,
  INLINE_IMAGE_ERROR_MESSAGE,
  NOTE_SIZE_ERROR_CODE,
  NOTE_SIZE_ERROR_MESSAGE,
  NOTE_WARNING_BYTES,
  getNoteContentBytes,
} from 'lib/noteContent';
import { store } from 'lib/store';

const SAVE_DELAY_MS = 1000;
const MAX_RETRY_DELAY_MS = 60 * 1000;
const MAX_BACKLINK_RETRIES = 5;

const CHECK_VIOLATION_ERROR_CODE = '23514';
const UNIQUE_VIOLATION_ERROR_CODE = '23505';

type Changes = Pick<NoteUpdate, 'title' | 'content'>;

type UnsavedNote = {
  /** The latest title and content, if they haven't been saved */
  changes: Changes;
  /** How many saves in a row failed for a temporary reason */
  failures: number;
  timer?: ReturnType<typeof setTimeout>;
  /** The save that is in progress */
  request?: Promise<void>;
};

/**
 * Notes with changes that aren't in the database yet. This is kept outside of
 * React so that changes are still saved after their note is closed. It has its
 * own copy of the changes because the notes in the store are emptied when the
 * app reloads them.
 */
const unsavedNotes = new Map<string, UnsavedNote>();

let listeners: Array<() => void> = [];

const subscribe = (listener: () => void) => {
  listeners = [...listeners, listener];
  return () => {
    listeners = listeners.filter((l) => l !== listener);
  };
};

const onUnsavedNotesChange = () => {
  if (unsavedNotes.size > 0) {
    window.addEventListener('beforeunload', warnAboutUnsavedNotes);
    window.addEventListener('online', retryFailedSaves);
  } else {
    window.removeEventListener('beforeunload', warnAboutUnsavedNotes);
    window.removeEventListener('online', retryFailedSaves);
  }
  for (const listener of listeners) {
    listener();
  }
};

const warnAboutUnsavedNotes = (event: BeforeUnloadEvent) => {
  event.preventDefault();
  // Older browsers only show the warning if this is set
  event.returnValue = true;
};

const retryFailedSaves = () => {
  for (const [noteId, { failures }] of unsavedNotes) {
    if (failures > 0) void saveNote(noteId);
  }
};

const getErrorToastId = (noteId: string) => `note-save-error-${noteId}`;

/** Records a change to a note and saves it after a short delay. */
export const changeNote = (noteId: string, changes: Changes) => {
  let unsavedNote = unsavedNotes.get(noteId);
  if (!unsavedNote) {
    unsavedNote = { changes: {}, failures: 0 };
    unsavedNotes.set(noteId, unsavedNote);
    onUnsavedNotesChange();
  }
  Object.assign(unsavedNote.changes, changes);

  // A save that is in progress schedules the next one when it finishes
  if (!unsavedNote.request) {
    scheduleSave(noteId, unsavedNote, SAVE_DELAY_MS);
  }
};

/** The latest changes to a note that aren't in the database yet. */
export const getUnsavedChanges = (noteId: string): Changes | undefined =>
  unsavedNotes.get(noteId)?.changes;

/**
 * Updates the content of a note that was changed outside of its editor, so that
 * saving the user's changes doesn't undo it.
 */
export const updateUnsavedContent = (noteId: string, content: Descendant[]) => {
  const changes = getUnsavedChanges(noteId);
  if (changes?.content) changes.content = content;
};

export const useIsNoteSaved = (noteId: string) =>
  useSyncExternalStore(
    subscribe,
    useCallback(() => !unsavedNotes.has(noteId), [noteId]),
    () => true
  );

export const useAreAllNotesSaved = () =>
  useSyncExternalStore(
    subscribe,
    () => unsavedNotes.size === 0,
    () => true
  );

/** Saves all changes now. Resolves to whether everything has been saved. */
export const saveAllNotes = async () => {
  await Promise.all(
    [...unsavedNotes].map(async ([noteId, { request }]) => {
      // That save may not have the latest changes
      await request;
      await saveNote(noteId);
    })
  );
  return unsavedNotes.size === 0;
};

const scheduleSave = (
  noteId: string,
  unsavedNote: UnsavedNote,
  delay: number
) => {
  clearTimeout(unsavedNote.timer);
  unsavedNote.timer = setTimeout(() => void saveNote(noteId), delay);
};

/** Saves the latest changes to a note, unless a save is already in progress. */
const saveNote = async (noteId: string) => {
  const unsavedNote = unsavedNotes.get(noteId);
  if (!unsavedNote) return;

  clearTimeout(unsavedNote.timer);
  unsavedNote.request ??= sendChanges(noteId, unsavedNote).finally(() => {
    unsavedNote.request = undefined;
  });
  await unsavedNote.request;
};

const sendChanges = async (noteId: string, unsavedNote: UnsavedNote) => {
  const sent = { ...unsavedNote.changes };
  const hasNewChanges = () =>
    unsavedNote.changes.title !== sent.title ||
    unsavedNote.changes.content !== sent.content;
  const isDeleted = () => !store.getState().notes[noteId];

  if (isDeleted()) {
    forgetNote(noteId, unsavedNote);
    return;
  }

  const response = await saveToDatabase({ id: noteId, ...sent });

  if (isDeleted()) {
    forgetNote(noteId, unsavedNote);
    return;
  }

  if (isTemporaryError(response)) {
    unsavedNote.failures++;
    if (unsavedNote.failures === 1) {
      toast.error("Your changes couldn't be saved. Trying again…", {
        toastId: getErrorToastId(noteId),
        autoClose: false,
      });
    }
    const delay = SAVE_DELAY_MS * 2 ** unsavedNote.failures;
    scheduleSave(noteId, unsavedNote, Math.min(delay, MAX_RETRY_DELAY_MS));
    return;
  }

  unsavedNote.failures = 0;
  toast.dismiss(getErrorToastId(noteId));

  if (response.error) {
    // Saving the same changes again would fail again, so wait for an edit
    const message = getErrorMessage(response.error, sent.title);
    toast.error(message, { toastId: message });
    if (hasNewChanges()) scheduleSave(noteId, unsavedNote, SAVE_DELAY_MS);
    return;
  }

  // The note can be edited while it's being saved, so keep what wasn't sent
  if (!hasNewChanges()) {
    forgetNote(noteId, unsavedNote);
    return;
  }
  if (unsavedNote.changes.title === sent.title) {
    delete unsavedNote.changes.title;
  }
  if (unsavedNote.changes.content === sent.content) {
    delete unsavedNote.changes.content;
  }
  scheduleSave(noteId, unsavedNote, SAVE_DELAY_MS);
};

const forgetNote = (noteId: string, unsavedNote: UnsavedNote) => {
  clearTimeout(unsavedNote.timer);
  toast.dismiss(getErrorToastId(noteId));
  unsavedNotes.delete(noteId);
  onUnsavedNotesChange();
};

type SaveError = { code?: string; message?: string };

const saveToDatabase = async (
  note: NoteUpdate
): Promise<{ error: SaveError | null; status?: number }> => {
  // Measuring the content serializes the entire note, so this isn't done on
  // every key press
  if (note.content && getNoteContentBytes(note.content) >= NOTE_WARNING_BYTES) {
    toast.warn('This note is close to the 5 MB limit.', {
      toastId: `note-size-warning-${note.id}`,
    });
  }

  const response = await updateNote(note);
  if (response.error || !note.title) {
    return response;
  }

  try {
    await updateBacklinks(note.title, note.id);
  } catch {
    // The error doesn't always say what went wrong, so don't retry forever
    const { failures = 0 } = unsavedNotes.get(note.id) ?? {};
    return { error: {}, status: failures < MAX_BACKLINK_RETRIES ? 0 : 400 };
  }
  return response;
};

const getErrorMessage = (error: SaveError, title?: string) => {
  switch (error.code) {
    case NOTE_SIZE_ERROR_CODE:
      return error.message === INLINE_IMAGE_DB_ERROR
        ? INLINE_IMAGE_ERROR_MESSAGE
        : NOTE_SIZE_ERROR_MESSAGE;
    case CHECK_VIOLATION_ERROR_CODE:
      return `This note cannot have an empty title. Please use a different title.`;
    case UNIQUE_VIOLATION_ERROR_CODE:
      return `There's already a note called ${title}. Please use a different title.`;
    default:
      return 'Something went wrong saving your note. Please try again later.';
  }
};
