import { useRef, useState, type JSX } from 'react';
import { Popover } from '@base-ui/react/popover';
import {
  IconAlertCircle,
  IconCircleCheck,
  IconWorldUpload,
} from '@tabler/icons-react';
import { appContainerRef } from 'components/Portal';
import { useCurrentNote } from 'utils/useCurrentNote';
import { Visibility } from 'types/supabase';
import { useStore } from 'lib/store';
import useFeature from 'utils/useFeature';
import { Feature } from 'constants/pricing';
import PublishMenuContent from './PublishMenuContent';

export default function PublishMenu() {
  const currentNote = useCurrentNote();

  const noteVisibility = useStore(
    (state) => state.notes[currentNote.id]?.visibility ?? Visibility.Private
  );
  const isNotePrivate = noteVisibility === Visibility.Private;

  const hasPublishingFeature = useFeature(Feature.Publish);

  const [isOpen, setIsOpen] = useState(false);
  const popupRef = useRef<HTMLDivElement>(null);

  const buttonClassName =
    'rounded-sm hover:bg-gray-300 active:bg-gray-400 dark:hover:bg-gray-700 dark:active:bg-gray-600';
  const iconClassName = 'text-gray-600 dark:text-gray-300';

  let publishButton: JSX.Element;
  if (isNotePrivate) {
    publishButton = (
      <>
        <IconWorldUpload size={20} className={iconClassName} />
        <span className="ml-1">Publish</span>
      </>
    );
  } else if (hasPublishingFeature) {
    publishButton = (
      <>
        <IconCircleCheck
          size={20}
          className="text-primary-600 dark:text-primary-300"
        />
        <span className="ml-1">Live</span>
      </>
    );
  } else {
    publishButton = (
      <>
        <IconAlertCircle
          size={20}
          className="text-yellow-600 dark:text-yellow-300"
        />
        <span className="ml-1">Not Live</span>
      </>
    );
  }

  return (
    <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger
        className={buttonClassName}
        data-testid="publish-menu-button"
      >
        <span className="flex items-center px-2 py-1">{publishButton}</span>
      </Popover.Trigger>
      <Popover.Portal container={appContainerRef}>
        <Popover.Positioner className="z-10" align="start">
          <Popover.Popup
            ref={popupRef}
            // Focus the popup so the checkbox doesn't open with a focus ring
            initialFocus={popupRef}
            data-testid="publish-menu"
            aria-label="Publish to the web"
            className="outline-hidden max-w-(--available-width) w-128 overflow-hidden rounded-sm bg-white p-6 shadow-popover dark:bg-gray-800"
          >
            <PublishMenuContent
              hasPublishingFeature={hasPublishingFeature}
              noteId={currentNote.id}
              isNotePrivate={isNotePrivate}
              onClose={() => setIsOpen(false)}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
