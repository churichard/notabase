import { ContentBlock, ElementType, type NotabaseElement } from 'types/slate';

// Returns true if the element is of type ContentBlock, false otherwise
export const isContentBlock = (
  element: NotabaseElement
): element is ContentBlock => {
  return (
    element.type === ElementType.Paragraph ||
    element.type === ElementType.HeadingOne ||
    element.type === ElementType.HeadingTwo ||
    element.type === ElementType.HeadingThree ||
    element.type === ElementType.ListItem ||
    element.type === ElementType.Blockquote ||
    element.type === ElementType.CodeBlock ||
    element.type === ElementType.ThematicBreak ||
    element.type === ElementType.Image ||
    element.type === ElementType.CheckListItem
  );
};

export const isTextType = (
  type: ElementType
): type is
  | ElementType.Paragraph
  | ElementType.HeadingOne
  | ElementType.HeadingTwo
  | ElementType.HeadingThree => {
  return (
    type === ElementType.Paragraph ||
    type === ElementType.HeadingOne ||
    type === ElementType.HeadingTwo ||
    type === ElementType.HeadingThree
  );
};
