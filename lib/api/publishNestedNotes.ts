import { NoteTreeItem, store } from 'lib/store';
import { getNoteTreeItem } from 'lib/storeUtils';
import { Visibility } from 'types/supabase';
import updateNote from 'lib/api/updateNote';

const getNoteIds = (item: NoteTreeItem): string[] => [
  item.id,
  ...item.children.flatMap(getNoteIds),
];

/**
 * Publishes the note with the given id and all of the notes nested under it.
 */
export default async function publishNestedNotes(noteId: string) {
  const item = getNoteTreeItem(store.getState().noteTree, noteId);
  const noteIds = item ? getNoteIds(item) : [noteId];
  await Promise.all(
    noteIds.map((id) => updateNote({ id, visibility: Visibility.Public }))
  );
}
