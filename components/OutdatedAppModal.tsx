import { useEffect, useState } from 'react';
import { saveAllNotes, useAreAllNotesSaved } from 'lib/noteSaver';
import useIsAppOutdated from 'utils/useIsAppOutdated';
import Modal from './Modal';

/** Asks the user to reload if this tab runs a version that is too old to use. */
export default function OutdatedAppModal() {
  const isOutdated = useIsAppOutdated();
  const isSaved = useAreAllNotesSaved();
  const [isSaving, setIsSaving] = useState(false);
  const [hasTriedToSave, setHasTriedToSave] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    if (isOutdated) void saveAllNotes();
  }, [isOutdated]);

  // Reloading would lose changes that can't be saved, so let the user go back to
  // their note to fix or copy them
  const canDismiss = hasTriedToSave && !isSaved;
  if (!isOutdated || (isDismissed && canDismiss)) {
    return null;
  }

  const onReload = async () => {
    setIsSaving(true);
    if (await saveAllNotes()) {
      window.location.reload();
      return;
    }
    setIsSaving(false);
    setHasTriedToSave(true);
  };

  const onDismiss = () => {
    if (canDismiss) setIsDismissed(true);
  };

  return (
    <Modal
      label="Reload Notabase"
      onClose={onDismiss}
      layoutClassName="flex min-h-full items-center justify-center p-4"
      className="w-full max-w-sm rounded-sm p-6 dark:text-gray-100"
    >
      <h1 className="mb-2 text-lg font-semibold">Reload to keep editing</h1>
      <p>
        {canDismiss
          ? "Some of your changes couldn't be saved. Try again, or go back to your note to copy them."
          : 'This tab has an old version of Notabase. Your changes will be saved before it reloads.'}
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <button
          className="btn disabled:cursor-wait disabled:opacity-50"
          onClick={onReload}
          disabled={isSaving}
        >
          {isSaving ? 'Saving…' : 'Reload'}
        </button>
        {canDismiss ? (
          <button className="btn-secondary px-4 py-2" onClick={onDismiss}>
            Back to note
          </button>
        ) : null}
      </div>
    </Modal>
  );
}
