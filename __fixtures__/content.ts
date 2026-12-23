import { ElementType } from 'types/slate';
import type {
  ExternalLink,
  FormattedText,
  NotabaseElement,
  NoteLink,
  Tag,
} from 'types/slate';

type Children = Array<NotabaseElement | FormattedText>;

/** Creates an element. A string is shorthand for a single text node. */
export const block = (
  type: ElementType,
  children: Children | string = '',
  props: Record<string, unknown> = {}
) =>
  ({
    id: 'block',
    type,
    ...props,
    children: typeof children === 'string' ? [{ text: children }] : children,
  }) as NotabaseElement;

export const paragraph = (children: Children | string = '') =>
  block(ElementType.Paragraph, children);

export const noteLink = (
  noteId: string,
  noteTitle: string,
  {
    customText,
    text = customText ?? noteTitle,
  }: Partial<{
    customText: string;
    text: string;
  }> = {}
): NoteLink => ({
  id: 'note-link',
  type: ElementType.NoteLink,
  noteId,
  noteTitle,
  ...(customText ? { customText } : {}),
  children: [{ text }],
});

export const externalLink = (url: string, text: string): ExternalLink => ({
  id: 'link',
  type: ElementType.ExternalLink,
  url,
  children: [{ text }],
});

export const tag = (name: string): Tag => ({
  id: 'tag',
  type: ElementType.Tag,
  name,
  children: [{ text: `#${name}` }],
});
