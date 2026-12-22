import { useEffect, useRef } from 'react';

/**
 * Returns a ref for an option in a list. Scrolls the list to the option when it
 * becomes selected. Unlike `scrollIntoView`, it never scrolls the page.
 */
export default function useScrollToSelected(isSelected: boolean) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const option = ref.current;
    const list = option?.parentElement;
    if (!isSelected || !option || !list) {
      return;
    }

    const optionRect = option.getBoundingClientRect();
    const listRect = list.getBoundingClientRect();
    const top = optionRect.top - listRect.top;
    const bottom = optionRect.bottom - listRect.bottom;
    if (top < 0) {
      list.scrollTop += top;
    } else if (bottom > 0) {
      // Keep the top of the option in view if the list is shorter than it
      list.scrollTop += Math.min(top, bottom);
    }
  }, [isSelected]);

  return ref;
}
