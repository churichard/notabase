import { useEffect, useRef, useState } from 'react';

/**
 * Keeps an element mounted after it closes until its CSS transitions finish.
 * Attach `ref` to the element, and render it while `isPresent` is true.
 */
export default function usePresence<T extends Element>(isOpen: boolean) {
  const ref = useRef<T>(null);

  const [isPresent, setIsPresent] = useState(isOpen);
  if (isOpen && !isPresent) {
    setIsPresent(true);
  }

  // False until the first close, so an element that starts open doesn't
  // animate in when the page loads
  const [hasClosed, setHasClosed] = useState(!isOpen);
  if (!isOpen && !hasClosed) {
    setHasClosed(true);
  }

  useEffect(() => {
    if (isOpen) {
      return;
    }
    let isCanceled = false;
    const animations = ref.current?.getAnimations?.() ?? [];
    Promise.allSettled(animations.map(({ finished }) => finished)).then(() => {
      if (!isCanceled) {
        setIsPresent(false);
      }
    });
    return () => {
      isCanceled = true;
    };
  }, [isOpen]);

  return { ref, isPresent, hasClosed };
}
