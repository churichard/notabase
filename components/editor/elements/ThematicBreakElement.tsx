import { ReactNode } from 'react';
import type { ElementAttributes } from './NoteElement';

type ThematicBreakElementProps = {
  children: ReactNode;
  attributes: ElementAttributes;
  className?: string;
  isSelected?: boolean;
};

export default function ThematicBreakElement(props: ThematicBreakElementProps) {
  const { children, attributes, className, isSelected } = props;
  return (
    <div className={`py-2 ${className}`} {...attributes}>
      <div
        className={`py-0.25 ${
          isSelected
            ? 'bg-primary-100 dark:bg-primary-900'
            : 'bg-gray-200 dark:bg-gray-700'
        }`}
      >
        {children}
      </div>
    </div>
  );
}
