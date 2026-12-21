import {
  cloneElement,
  useState,
  type HTMLProps,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import {
  FloatingPortal,
  useDismiss,
  useFocus,
  useHover,
  useInteractions,
  useMergeRefs,
  useRole,
  type Placement,
} from '@floating-ui/react';
import useAnchoredPosition from 'utils/useAnchoredPosition';

type TooltipProps = {
  // The child receives the hover and focus handlers and the ref, so it must be
  // an element that renders a DOM node
  children: ReactElement<HTMLProps<Element> & { ref?: Ref<Element> }>;
  content: ReactNode;
  placement?: Placement;
  disabled?: boolean;
  // Milliseconds before showing and hiding, or one value for both
  delay?: number | [number, number];
};

export default function Tooltip(props: TooltipProps) {
  const {
    children,
    content,
    placement = 'top',
    disabled = false,
    delay = 0,
  } = props;

  const [isOpen, setIsOpen] = useState(false);
  const isVisible = isOpen && !disabled;

  const { refs, floatingStyles, context } = useAnchoredPosition(placement, 6, {
    open: isVisible,
    onOpenChange: setIsOpen,
  });

  const [openDelay, closeDelay] = Array.isArray(delay) ? delay : [delay, delay];
  const { getReferenceProps, getFloatingProps } = useInteractions([
    useHover(context, {
      enabled: !disabled,
      mouseOnly: true,
      delay: { open: openDelay, close: closeDelay },
    }),
    useFocus(context, { enabled: !disabled }),
    useDismiss(context, { referencePress: true }),
    useRole(context, { role: 'tooltip' }),
  ]);

  const ref = useMergeRefs([refs.setReference, children.props.ref]);

  return (
    <>
      {cloneElement(children, getReferenceProps({ ...children.props, ref }))}
      {isVisible ? (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            className="pointer-events-none z-[9999] max-w-[350px] rounded-sm bg-[#333] px-[9px] py-[5px] text-sm leading-[1.4] text-white"
            {...getFloatingProps()}
          >
            {content}
          </div>
        </FloatingPortal>
      ) : null}
    </>
  );
}
