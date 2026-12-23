import { memo, useMemo } from 'react';
import type { NotePath } from 'editor/nodes';
import ErrorBoundary from 'components/ErrorBoundary';
import { ProvideCurrentNote } from 'utils/useCurrentNote';
import { store } from 'lib/store';
import STRINGS from 'constants/strings';
import Backlinks from 'components/editor/backlinks/Backlinks';
import PublishNoteContent from './PublishNoteContent';
import PublishTitle from './PublishTitle';
import PublishNoteHeader from './PublishNoteHeader';

type Props = {
  noteId: string;
  highlightedPath?: NotePath;
  className?: string;
};

function PublishNote(props: Props) {
  const { noteId, highlightedPath, className } = props;

  const currentNoteValue = useMemo(() => ({ id: noteId }), [noteId]);

  const noteContainerClassName =
    'flex flex-col shrink-0 md:shrink w-full bg-white dark:bg-gray-900 dark:text-gray-100';
  const errorContainerClassName = `${noteContainerClassName} items-center justify-center h-full p-4`;

  const noteExists = !!store.getState().notes[noteId];

  return (
    <ErrorBoundary
      fallback={
        <div className={errorContainerClassName}>
          <p>An unexpected error occurred when rendering this note.</p>
        </div>
      }
    >
      <ProvideCurrentNote value={currentNoteValue}>
        <div id={noteId} className={`${noteContainerClassName} ${className}`}>
          <PublishNoteHeader />
          <div className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden">
            <div className="mx-auto flex w-full flex-1 flex-col md:w-128 lg:w-160 xl:w-192">
              {noteExists ? (
                <>
                  <PublishTitle
                    className="px-8 pb-1 pt-8 md:px-12 md:pt-12"
                    noteId={noteId}
                  />
                  <PublishNoteContent
                    className="flex-1 px-8 pb-8 pt-2 md:px-12 md:pb-12"
                    noteId={noteId}
                    highlightedPath={highlightedPath}
                  />
                  <Backlinks className="mx-4 mb-8 md:mx-8 md:mb-12" />
                </>
              ) : (
                <div className={errorContainerClassName}>
                  <p className="mt-6 text-center text-2xl">
                    {STRINGS.error.notePermissionError}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </ProvideCurrentNote>
    </ErrorBoundary>
  );
}

export default memo(PublishNote);
