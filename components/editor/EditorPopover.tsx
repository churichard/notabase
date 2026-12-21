import { ReactNode, useMemo, useEffect } from 'react';
import type { Range } from 'slate';
import { ReactEditor, useSlate } from 'slate-react';
import type { Placement } from '@floating-ui/react';
import Portal from 'components/Portal';
import useAnchoredPosition from 'utils/useAnchoredPosition';
import useOnClickOutside from 'utils/useOnClickOutside';
import useHotkeys from 'utils/useHotkeys';

type Props = {
  children: ReactNode;
  className?: string;
  placement?: Placement;
  selection?: Range;
  onClose?: () => void;
};

export default function EditorPopover(props: Props) {
  const { children, className = '', placement, selection, onClose } = props;
  const editor = useSlate();

  const { refs, elements, floatingStyles } = useAnchoredPosition(
    placement,
    12,
    {
      // Position with top/left instead of a transform, which breaks text
      // selection when selecting over the popover
      transform: false,
    }
  );
  useOnClickOutside(elements.floating, onClose);

  const hotkeys = useMemo(
    () => [
      {
        hotkey: 'esc',
        callback: () => onClose?.(),
      },
    ],
    [onClose]
  );
  useHotkeys(hotkeys);

  // Update popover reference element when the editor changes
  useEffect(() => {
    // Returns the DOM range of the prop selection or the window selection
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
      if (domSelection && domSelection.rangeCount > 0) {
        return domSelection.getRangeAt(0);
      }
      return null;
    };

    // Virtual element to be used as the popover reference element
    // We need this in order to position the popover relative to the selection (not just the DOM node)
    const virtualElement = {
      getBoundingClientRect: () =>
        getDOMRange()?.getBoundingClientRect() ?? new DOMRect(),
      contextElement: getDOMRange()?.startContainer.parentElement ?? undefined,
    };

    refs.setPositionReference(virtualElement);
  }, [editor, editor.selection, selection, refs]);

  return (
    <Portal>
      <div
        data-testid="editor-popover"
        ref={refs.setFloating}
        className={`z-10 flex items-stretch overflow-hidden rounded-sm border bg-white shadow-popover transition-opacity dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 ${className}`}
        style={floatingStyles}
      >
        {children}
      </div>
    </Portal>
  );
}
