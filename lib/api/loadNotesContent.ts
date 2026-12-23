import { getUnsavedChanges } from 'lib/noteSaver';
import supabase from 'lib/supabase';
import type { Note } from 'types/supabase';

export default async function loadNotesContent(noteIds: string[]) {
  if (noteIds.length === 0) return new Map<Note['id'], Note['content']>();

  // The database doesn't have changes that are still being saved. A save can
  // finish while this is loading, so get the changes from before then too.
  const getUnsavedContent = (noteId: string) =>
    getUnsavedChanges(noteId)?.content;
  const unsavedContent = new Map(
    noteIds.map((noteId) => [noteId, getUnsavedContent(noteId)])
  );

  const { data, error } = await supabase
    .from('notes')
    .select('id, content')
    .in('id', noteIds);
  if (error) throw error;
  return new Map(
    data.map(({ id, content }) => [
      id,
      getUnsavedContent(id) ?? unsavedContent.get(id) ?? content,
    ])
  );
}
