import type { ReactNode } from 'react';
import { useRef, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/** For portals that take a container. Popups need to be inside it for dark mode. */
export const appContainerRef = {
  get current() {
    return document.querySelector<HTMLElement>('#app-container');
  },
};

type Props = {
  children: ReactNode;
  selector?: string;
};

export default function Portal({ children, selector }: Props) {
  const ref = useRef<Element | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    ref.current = document.querySelector(selector ?? '#app-container');
    setMounted(true);
  }, [selector]);

  return mounted && ref.current ? createPortal(children, ref.current) : null;
}
