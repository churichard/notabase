import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  Tooltip as BaseTooltip,
  type TooltipPositionerProps,
} from '@base-ui/react/tooltip';

const LONG_PRESS_MS = 500;

type TooltipProps = {
  // The child receives the hover and focus handlers and the ref, so it must be
  // an element that renders a DOM node
  children: ReactElement;
  content: ReactNode;
  side?: TooltipPositionerProps['side'];
  align?: TooltipPositionerProps['align'];
  disabled?: boolean;
  // Milliseconds before showing
  delay?: number;
  // Whether a long press shows the tooltip on touch screens
  touch?: boolean;
};

export default function Tooltip(props: TooltipProps) {
  const {
    children,
    content,
    side = 'top',
    align = 'center',
    disabled = false,
    delay = 0,
    touch = true,
  } = props;

  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const isVisible = isOpen && !disabled;

  const longPressTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(longPressTimer.current), []);
  const cancelPress = () => window.clearTimeout(longPressTimer.current);
  const endPress = () => {
    cancelPress();
    setIsOpen(false);
  };
  // Base UI only shows tooltips on hover and focus
  const longPressProps =
    touch && !disabled
      ? {
          onTouchStart: () => {
            cancelPress();
            longPressTimer.current = window.setTimeout(
              () => setIsOpen(true),
              LONG_PRESS_MS
            );
          },
          // Moving the finger means the user is scrolling, not pressing
          onTouchMove: cancelPress,
          onTouchEnd: endPress,
          onTouchCancel: endPress,
        }
      : undefined;

  return (
    <BaseTooltip.Root
      open={isVisible}
      onOpenChange={setIsOpen}
      disabled={disabled}
      disableHoverablePopup
    >
      <BaseTooltip.Trigger
        render={children}
        delay={delay}
        aria-describedby={isVisible ? id : undefined}
        {...longPressProps}
      />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner
          side={side}
          align={align}
          sideOffset={6}
          collisionPadding={0}
          collisionAvoidance={{ fallbackAxisSide: 'none' }}
          className="pointer-events-none z-[9999]"
        >
          <BaseTooltip.Popup
            id={id}
            role="tooltip"
            className="max-w-[350px] rounded-sm bg-[#333] px-[9px] py-[5px] text-sm leading-[1.4] text-white"
          >
            {content}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
