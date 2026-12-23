import { MouseEvent, ReactNode, useCallback } from 'react';
import classNames from 'classnames';
import { Tag } from 'types/slate';
import { SidebarTab, useStore } from 'lib/store';
import { isMobile } from 'utils/device';
import type { ElementAttributes } from './NoteElement';

type Props = {
  element: Tag;
  children: ReactNode;
  attributes: ElementAttributes;
  className?: string;
  isSelected?: boolean;
};

export default function TagElement(props: Props) {
  const { className, element, children, attributes, isSelected } = props;

  const setIsSidebarOpen = useStore((state) => state.setIsSidebarOpen);
  const setSidebarTab = useStore((state) => state.setSidebarTab);
  const setSidebarSearchQuery = useStore(
    (state) => state.setSidebarSearchQuery
  );

  const tagClassName = classNames(
    'p-0.25 rounded-sm cursor-pointer border-b border-gray-200 text-gray-600 dark:text-gray-400 hover:bg-gray-100 active:bg-gray-200 dark:border-gray-700 dark:hover:bg-gray-800 dark:active:bg-gray-700',
    { 'bg-primary-100 dark:bg-primary-900': isSelected },
    className
  );

  const onClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      setSidebarTab(SidebarTab.Search);
      setSidebarSearchQuery(`#${element.name}`);
      if (isMobile()) {
        setIsSidebarOpen(true);
      }
    },
    [setSidebarTab, setSidebarSearchQuery, setIsSidebarOpen, element.name]
  );

  return (
    <span
      role="button"
      className={tagClassName}
      onClick={onClick}
      contentEditable={false}
      {...attributes}
    >
      #{element.name}
      {children}
    </span>
  );
}
