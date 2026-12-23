import type { PickPartial } from 'types/utils';
import supabase from 'lib/supabase';
import type { Note } from 'types/supabase';
import { store } from 'lib/store';
import {
  hasInlineImageData,
  INLINE_IMAGE_DB_ERROR,
  NOTE_SIZE_ERROR_CODE,
} from 'lib/noteContent';

export type NoteUpdate = PickPartial<
  Note,
  'user_id' | 'content' | 'title' | 'created_at' | 'updated_at' | 'visibility'
>;

// Large notes can take a while to upload on a slow connection
const TIMEOUT_MS = 60 * 1000;

/** The last update of each note that hasn't finished */
const pendingUpdates = new Map<string, Promise<unknown>>();

/**
 * Updates a note in the database. Updates to the same note are sent one at a
 * time, so that an older one can't arrive last and overwrite a newer one.
 */
export default function updateNote(note: NoteUpdate) {
  const update = Promise.resolve(pendingUpdates.get(note.id)).then(() =>
    sendUpdate(note)
  );
  const settled = update
    .catch(() => {})
    .finally(() => {
      if (pendingUpdates.get(note.id) === settled) {
        pendingUpdates.delete(note.id);
      }
    });
  pendingUpdates.set(note.id, settled);
  return update;
}

async function sendUpdate(note: NoteUpdate) {
  // The size limit is deliberately left to the database trigger, which allows
  // grandfathered oversized notes to shrink back under the limit
  if (note.content && hasInlineImageData(note.content)) {
    return {
      data: null,
      error: { code: NOTE_SIZE_ERROR_CODE, message: INLINE_IMAGE_DB_ERROR },
    };
  }

  const abortController = new AbortController();
  const timeout = setTimeout(() => abortController.abort(), TIMEOUT_MS);
  const response = await supabase
    .from('notes')
    .update({ ...note, updated_at: new Date().toISOString() })
    .eq('id', note.id)
    .select('id, updated_at, visibility')
    .abortSignal(abortController.signal)
    .single();
  clearTimeout(timeout);

  if (response.data) {
    // Update certain properties locally
    store.getState().updateNote({
      id: note.id,
      updated_at: response.data.updated_at,
      visibility: response.data.visibility,
    });
  }

  return response;
}
