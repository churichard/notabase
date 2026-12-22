import { useState, type ReactNode } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { appContainerRef } from 'components/Portal';

type Props = {
  children: ReactNode;
  /** Names the dialog for screen readers. */
  label: string;
  onClose: () => void;
  /** Positions the dialog on the page. */
  layoutClassName: string;
  className: string;
};

/** A dialog that is open for as long as it's rendered. */
export default function Modal(props: Props) {
  const { children, label, onClose, layoutClassName, className } = props;

  // An autoFocus input takes focus before the dialog can record what had it, so
  // record it here for when the dialog closes
  const [opener] = useState(() => document.activeElement);

  return (
    <Dialog.Root
      open
      onOpenChange={(_isOpen, { reason, event, cancel }) => {
        // Toasts are outside the dialog, but dismissing one shouldn't close it
        if (
          reason === 'outside-press' &&
          event.target instanceof Element &&
          event.target.closest('.Toastify')
        ) {
          cancel();
          return;
        }
        onClose();
      }}
    >
      <Dialog.Portal
        container={appContainerRef}
        className="absolute left-0 top-0 z-20"
      >
        <Dialog.Backdrop className="fixed inset-0 bg-black opacity-30" />
        <Dialog.Viewport className="fixed inset-0 overflow-y-auto">
          <div className={layoutClassName}>
            <Dialog.Popup
              aria-label={label}
              finalFocus={() =>
                opener instanceof HTMLElement && opener.isConnected
                  ? opener
                  : null
              }
              className={`outline-hidden bg-white shadow-popover dark:bg-gray-800 ${className}`}
            >
              {children}
            </Dialog.Popup>
          </div>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
