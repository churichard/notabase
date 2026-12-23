import type { ReactNode, Ref } from 'react';
import { ElementType, type NotabaseElement } from 'types/slate';
import ParagraphElement from './ParagraphElement';
import ImageElement from './ImageElement';
import ThematicBreakElement from './ThematicBreakElement';
import ExternalLinkElement from './ExternalLinkElement';
import NoteLinkElement from './NoteLinkElement';
import CheckListItemElement from './CheckListItemElement';
import TagElement from './TagElement';

/** Attributes for the element's outermost DOM node */
export type ElementAttributes = {
  // oxlint-disable-next-line typescript/no-explicit-any
  ref?: Ref<any>;
  dir?: 'auto' | 'rtl';
  contentEditable?: boolean;
};

export type NoteElementProps = {
  element: NotabaseElement;
  children: ReactNode;
  attributes: ElementAttributes;
  className?: string;
  /** Shows that the cursor is on the element */
  isSelected?: boolean;
  /** Lets the user check and uncheck a checklist item */
  onCheckedChange?: (checked: boolean) => void;
};

/** An element of a note, both in the editor and in read-only notes. */
export default function NoteElement(props: NoteElementProps) {
  const {
    className = '',
    attributes,
    children,
    element,
    isSelected,
    onCheckedChange,
  } = props;

  switch (element.type) {
    case ElementType.HeadingOne:
      return (
        <h1 className={`text-2xl font-semibold ${className}`} {...attributes}>
          {children}
        </h1>
      );
    case ElementType.HeadingTwo:
      return (
        <h2 className={`text-xl font-semibold ${className}`} {...attributes}>
          {children}
        </h2>
      );
    case ElementType.HeadingThree:
      return (
        <h3 className={`text-lg font-semibold ${className}`} {...attributes}>
          {children}
        </h3>
      );
    case ElementType.ListItem:
      return (
        <li className={className} {...attributes}>
          {children}
        </li>
      );
    case ElementType.BulletedList:
      return (
        <ul className={`ml-6 list-disc ${className}`} {...attributes}>
          {children}
        </ul>
      );
    case ElementType.NumberedList:
      return (
        <ol className={`ml-6 list-decimal ${className}`} {...attributes}>
          {children}
        </ol>
      );
    case ElementType.CheckListItem:
      return (
        <CheckListItemElement
          className={className}
          element={element}
          attributes={attributes}
          onCheckedChange={onCheckedChange}
        >
          {children}
        </CheckListItemElement>
      );
    case ElementType.Blockquote:
      return (
        <blockquote className={`border-l-4 pl-4 ${className}`} {...attributes}>
          {children}
        </blockquote>
      );
    case ElementType.CodeBlock:
      return (
        <pre
          className={`whitespace-pre-wrap rounded-sm border border-gray-200 bg-gray-100 p-2 dark:border-gray-700 dark:bg-gray-800 ${className}`}
          {...attributes}
        >
          {children}
        </pre>
      );
    case ElementType.ThematicBreak:
      return (
        <ThematicBreakElement
          className={className}
          attributes={attributes}
          isSelected={isSelected}
        >
          {children}
        </ThematicBreakElement>
      );
    case ElementType.ExternalLink:
      return (
        <ExternalLinkElement
          className={className}
          element={element}
          attributes={attributes}
        >
          {children}
        </ExternalLinkElement>
      );
    case ElementType.NoteLink:
      return (
        <NoteLinkElement
          className={className}
          element={element}
          attributes={attributes}
          isSelected={isSelected}
        >
          {children}
        </NoteLinkElement>
      );
    case ElementType.Tag:
      return (
        <TagElement
          className={className}
          element={element}
          attributes={attributes}
          isSelected={isSelected}
        >
          {children}
        </TagElement>
      );
    case ElementType.Image:
      return (
        <ImageElement
          className={className}
          element={element}
          attributes={attributes}
          isSelected={isSelected}
        >
          {children}
        </ImageElement>
      );
    default:
      return (
        <ParagraphElement className={className} attributes={attributes}>
          {children}
        </ParagraphElement>
      );
  }
}
