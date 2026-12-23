import { ReactNode } from 'react';
import classNames from 'classnames';
import { NoteLink } from 'types/slate';
import useOnNoteLinkClick from 'editor/useOnNoteLinkClick';
import Tooltip from 'components/Tooltip';
import { useCurrentNote } from 'utils/useCurrentNote';
import type { ElementAttributes } from './NoteElement';

type NoteLinkElementProps = {
  element: NoteLink;
  children: ReactNode;
  attributes: ElementAttributes;
  className?: string;
  isSelected?: boolean;
};

export default function NoteLinkElement(props: NoteLinkElementProps) {
  const { className, element, children, attributes, isSelected } = props;

  const currentNote = useCurrentNote();
  const { onClick: onNoteLinkClick, defaultStackingBehavior } =
    useOnNoteLinkClick(currentNote.id);

  const noteLinkClassName = classNames(
    'p-0.25 rounded-sm cursor-pointer border-b border-gray-200 text-primary-600 dark:text-primary-400 hover:bg-gray-100 active:bg-gray-200 dark:border-gray-700 dark:hover:bg-gray-800 dark:active:bg-gray-700',
    { 'bg-primary-100 dark:bg-primary-900': isSelected },
    className
  );

  return (
    <Tooltip content={element.noteTitle} side="bottom" align="start">
      <span
        role="button"
        className={noteLinkClassName}
        data-testid="note-link-element"
        onClick={(e) => {
          e.stopPropagation();
          onNoteLinkClick(element.noteId, defaultStackingBehavior(e));
        }}
        contentEditable={false}
        {...attributes}
      >
        {element.customText ?? element.noteTitle}
        {children}
      </span>
    </Tooltip>
  );
}
