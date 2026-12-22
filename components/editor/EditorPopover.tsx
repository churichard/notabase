import { useMemo, useState, type ReactNode } from 'react';
import type { Range } from 'slate';
import { ReactEditor, useSlate } from 'slate-react';
import { Popover, type PopoverPositionerProps } from '@base-ui/react/popover';
import { appContainerRef } from 'components/Portal';
import useOnClickOutside from 'utils/useOnClickOutside';

type Props = {
  children: ReactNode;
  className?: string;
  side?: PopoverPositionerProps['side'];
  align?: PopoverPositionerProps['align'];
  selection?: Range;
  onClose?: () => void;
};

/**
 * A popover next to `selection`, or next to the current selection. It doesn't
 * take focus from the editor.
 */
export default function EditorPopover(props: Props) {
  const {
    children,
    className = '',
    side = 'bottom',
    align = 'center',
    selection,
    onClose,
  } = props;
  const editor = useSlate();

  // Base UI closes on click. Close on mousedown too, or dragging a selection
  // over the popover would select the text inside it.
  const [popup, setPopup] = useState<HTMLDivElement | null>(null);
  useOnClickOutside(popup, onClose);

  // A new anchor makes the popover update its position, so create one each time
  // the selection changes
  const editorSelection = editor.selection;
  const anchor = useMemo(() => {
    const getDOMRange = () => {
      // Use the selection prop if it was passed in; otherwise, use the window selection
      if (selection) {
        try {
          return ReactEditor.toDOMRange(editor, selection);
        } catch (e) {
          // Do nothing - use window selection instead
        }
      }
      const domSelection = window.getSelection();
      if (editorSelection && domSelection && domSelection.rangeCount > 0) {
        return domSelection.getRangeAt(0);
      }
      return null;
    };

    return {
      getBoundingClientRect: () =>
        getDOMRange()?.getBoundingClientRect() ?? new DOMRect(),
      contextElement: getDOMRange()?.startContainer.parentElement ?? undefined,
    };
  }, [editor, editorSelection, selection]);

  return (
    <Popover.Root open onOpenChange={() => onClose?.()}>
      <Popover.Portal container={appContainerRef}>
        <Popover.Positioner
          anchor={anchor}
          side={side}
          align={align}
          sideOffset={12}
          collisionPadding={0}
          collisionAvoidance={{ align: 'shift', fallbackAxisSide: 'none' }}
          className="z-10"
        >
          <Popover.Popup
            ref={setPopup}
            data-testid="editor-popover"
            role={undefined}
            initialFocus={false}
            finalFocus={false}
            className={`outline-hidden max-h-(--available-height) flex items-stretch overflow-hidden rounded-sm border bg-white shadow-popover dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 ${className}`}
          >
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
