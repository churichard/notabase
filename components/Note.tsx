import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import type { Descendant, Path } from 'slate';
import { toast } from 'react-toastify';
import { useRouter } from 'next/router';
import Editor from 'components/editor/Editor';
import Title from 'components/editor/Title';
import { store, useStore } from 'lib/store';
import { ProvideCurrentNote } from 'utils/useCurrentNote';
import { caseInsensitiveStringEqual } from 'utils/string';
import STRINGS from 'constants/strings';
import loadNoteContent from 'lib/api/loadNoteContent';
import { changeNote, useIsNoteSaved } from 'lib/noteSaver';
import PageLoading from './PageLoading';
import Backlinks from './editor/backlinks/Backlinks';
import NoteHeader from './editor/NoteHeader';
import ErrorBoundary from './ErrorBoundary';

type Props = {
  noteId: string;
  highlightedPath?: Path;
  className?: string;
};

function Note(props: Props) {
  const { noteId, highlightedPath, className } = props;
  const router = useRouter();

  const updateNote = useStore((state) => state.updateNote);
  const isContentLoaded = useStore(
    (state) => !!state.loadedNoteContent[noteId]
  );
  const [contentLoadFailed, setContentLoadFailed] = useState(false);

  useEffect(() => {
    setContentLoadFailed(false);
    if (isContentLoaded) {
      return;
    }
    let cancelled = false;
    loadNoteContent(noteId).then((loaded) => {
      if (!loaded && !cancelled) setContentLoadFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [isContentLoaded, noteId]);

  const isSaved = useIsNoteSaved(noteId);

  const onTitleChange = useCallback(
    (title: string) => {
      // Only update note title in storage if there isn't already a note with that title
      const newTitle = title || getUntitledTitle(noteId);
      const notesArr = Object.values(store.getState().notes);
      const isTitleUnique =
        notesArr.findIndex(
          (n) =>
            n.id !== noteId && caseInsensitiveStringEqual(n.title, newTitle)
        ) === -1;
      if (isTitleUnique) {
        updateNote({ id: noteId, title: newTitle });
        changeNote(noteId, { title: newTitle });
      } else {
        toast.error(
          `There's already a note called ${newTitle}. Please use a different title.`
        );
      }
    },
    [noteId, updateNote]
  );

  const onEditorValueChange = useCallback(
    (content: Descendant[]) => changeNote(noteId, { content }),
    [noteId]
  );

  // Prompt the user with a dialog box about unsaved changes if they navigate away
  useEffect(() => {
    const warningText =
      'You have unsaved changes — are you sure you wish to leave this page?';

    const handleBrowseAway = () => {
      if (isSaved) return;
      if (window.confirm(warningText)) return;
      router.events.emit('routeChangeError');
      throw 'routeChange aborted';
    };

    router.events.on('routeChangeStart', handleBrowseAway);

    return () => {
      router.events.off('routeChangeStart', handleBrowseAway);
    };
  }, [router, isSaved]);

  const noteContainerClassName =
    'flex flex-col shrink-0 md:shrink w-full bg-white dark:bg-gray-900 dark:text-gray-100';
  const errorContainerClassName = `${noteContainerClassName} items-center justify-center h-full p-4`;

  const currentNoteValue = useMemo(() => ({ id: noteId }), [noteId]);

  const noteExists = useMemo(() => !!store.getState().notes[noteId], [noteId]);
  if (!noteExists) {
    return (
      <div className={errorContainerClassName}>
        <p className="text-2xl">{STRINGS.error.notePermissionError}</p>
      </div>
    );
  }

  if (contentLoadFailed) {
    return (
      <div className={errorContainerClassName}>
        <p className="text-2xl">{STRINGS.error.notePermissionError}</p>
      </div>
    );
  }

  if (!isContentLoaded) {
    return <PageLoading />;
  }

  return (
    <ErrorBoundary
      fallback={
        <div className={errorContainerClassName}>
          <p className="text-2xl">
            An unexpected error occurred when rendering this note.
          </p>
        </div>
      }
    >
      <ProvideCurrentNote value={currentNoteValue}>
        <div id={noteId} className={`${noteContainerClassName} ${className}`}>
          <NoteHeader />
          <div className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden">
            <div className="mx-auto flex w-full flex-1 flex-col md:w-128 lg:w-160 xl:w-192">
              <Title
                className="px-8 pb-1 pt-8 md:px-12 md:pt-12"
                noteId={noteId}
                onChange={onTitleChange}
              />
              <Editor
                className="flex-1 px-8 pb-8 pt-2 md:px-12 md:pb-12"
                noteId={noteId}
                onChange={onEditorValueChange}
                highlightedPath={highlightedPath}
              />
              <Backlinks className="mx-4 mb-8 md:mx-8 md:mb-12" />
            </div>
          </div>
        </div>
      </ProvideCurrentNote>
    </ErrorBoundary>
  );
}

export default memo(Note);

// Get a unique "Untitled" title, ignoring the specified noteId.
const getUntitledTitle = (noteId: string) => {
  const title = 'Untitled';

  const getResult = () => (suffix > 0 ? `${title} ${suffix}` : title);

  let suffix = 0;
  const notesArr = Object.values(store.getState().notes);
  while (
    notesArr.findIndex(
      (note) =>
        note.id !== noteId &&
        caseInsensitiveStringEqual(note.title, getResult())
    ) > -1
  ) {
    suffix += 1;
  }

  return getResult();
};
