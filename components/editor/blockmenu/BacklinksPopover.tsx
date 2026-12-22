import { useCallback, useMemo, useEffect, useRef } from 'react';
import { Node } from 'slate';
import { Popover } from '@base-ui/react/popover';
import { ReferenceableBlockElement } from 'types/slate';
import { appContainerRef } from 'components/Portal';
import updateBlockBacklinks from 'editor/backlinks/updateBlockBacklinks';
import { Store, useShallow, useStore } from 'lib/store';
import BlockBacklinks from '../backlinks/BlockBacklinks';
import { getNumOfMatches } from '../backlinks/Backlinks';

const UPDATE_BLOCK_BACKLINKS_DEBOUNCE_MS = 500;

type BacklinksPopoverProps = {
  element: ReferenceableBlockElement;
};

export default function BacklinksPopover(props: BacklinksPopoverProps) {
  const { element } = props;

  const blockBacklinksSelector = useCallback(
    (state: Store) => state.blockIdToBacklinksMap[element.id] ?? [],
    [element.id]
  );
  const blockBacklinks = useStore(useShallow(blockBacklinksSelector));
  const numOfMatches = useMemo(
    () => getNumOfMatches(blockBacklinks),
    [blockBacklinks]
  );

  // Update block references with the proper text when the block has changed
  const currentElementText = useMemo(() => Node.string(element), [element]);
  const prevSavedElementText = useRef<string>(currentElementText);
  useEffect(() => {
    // Only update if it is not the first render, there are backlinks, and the element text has updated
    if (
      numOfMatches > 0 &&
      prevSavedElementText.current !== currentElementText
    ) {
      const handler = setTimeout(() => {
        updateBlockBacklinks(element.id, blockBacklinks, currentElementText);
        prevSavedElementText.current = currentElementText;
      }, UPDATE_BLOCK_BACKLINKS_DEBOUNCE_MS);

      return () => {
        clearTimeout(handler);
      };
    }
  }, [numOfMatches, currentElementText, blockBacklinks, element.id]);

  return numOfMatches > 0 ? (
    <Popover.Root>
      <Popover.Trigger
        className="focus:outline-hidden absolute -right-8 top-0.5 flex h-6 w-6 select-none items-center justify-center rounded-sm text-sm font-medium text-primary-700 hover:bg-gray-100 active:bg-gray-200 dark:text-primary-400 dark:hover:bg-gray-800 dark:active:bg-gray-700"
        contentEditable={false}
      >
        {numOfMatches}
      </Popover.Trigger>
      <Popover.Portal container={appContainerRef}>
        <Popover.Positioner
          className="data-anchor-hidden:pointer-events-none data-anchor-hidden:invisible z-10"
          align="end"
          sideOffset={6}
        >
          <Popover.Popup
            className="outline-hidden max-h-128 w-64 overflow-y-auto rounded bg-white p-2 shadow-popover dark:bg-gray-800 md:w-96 lg:w-128"
            contentEditable={false}
            aria-label="Block references"
          >
            <BlockBacklinks backlinks={blockBacklinks} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  ) : null;
}
