import {
  autoUpdate,
  flip,
  hide,
  offset,
  shift,
  useFloating,
  type Placement,
  type UseFloatingOptions,
} from '@floating-ui/react';

/**
 * Positions a floating element next to its reference element, flipping and
 * shifting it to stay in view. `gap` is the distance from the reference.
 */
export default function useAnchoredPosition(
  placement: Placement = 'bottom',
  gap = 0,
  options: Omit<UseFloatingOptions, 'placement' | 'middleware'> = {}
) {
  return useFloating({
    placement,
    whileElementsMounted: autoUpdate,
    middleware: [offset(gap), flip(), shift(), hide()],
    ...options,
  });
}
