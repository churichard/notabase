import { ReactNode } from 'react';
import { CheckListItem } from 'types/slate';
import type { ElementAttributes } from './NoteElement';

type Props = {
  element: CheckListItem;
  children: ReactNode;
  attributes: ElementAttributes;
  className?: string;
  /** The item is read-only if this is missing */
  onCheckedChange?: (checked: boolean) => void;
};

export default function CheckListItemElement(props: Props) {
  const { attributes, children, element, className, onCheckedChange } = props;
  const { checked } = element;
  const readOnly = !onCheckedChange;

  return (
    <div className={`flex items-center ${className}`} {...attributes}>
      <div
        className="mr-2 flex select-none items-center justify-center"
        contentEditable={false}
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onCheckedChange?.(event.target.checked)}
          className={`not-checked:bg-transparent not-checked:hover:bg-gray-100 not-checked:active:bg-gray-200 dark:not-checked:hover:bg-gray-800 dark:not-checked:active:bg-gray-700 border-2 text-primary-500 hover:text-primary-600 focus:ring-0 active:text-primary-700 ${
            readOnly ? 'cursor-[inherit]' : ''
          }`}
        />
      </div>
      <span
        contentEditable={!readOnly}
        suppressContentEditableWarning
        className={`flex-1 ${
          checked ? 'line-through opacity-60' : 'opacity-100'
        }`}
      >
        {children}
      </span>
    </div>
  );
}
