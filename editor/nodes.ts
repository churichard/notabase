import {
  ElementType,
  type FormattedText,
  type InlineElement,
  type NotabaseElement,
} from 'types/slate';

/** A piece of a note's content, as it is saved */
export type NoteNode = NotabaseElement | FormattedText;

/** The index of a node in each of its ancestors, starting from the note */
export type NotePath = number[];

type NodeEntry = {
  node: NoteNode;
  path: NotePath;
  /** The element that the node is in, if it isn't at the top level */
  parent?: NodeEntry & { node: NotabaseElement };
};

const INLINE_TYPES: ElementType[] = [
  ElementType.ExternalLink,
  ElementType.NoteLink,
  ElementType.Tag,
];

// Elements that are shown from their own properties, not from their children
const VOID_TYPES: ElementType[] = [
  ElementType.NoteLink,
  ElementType.Tag,
  ElementType.ThematicBreak,
  ElementType.Image,
];

export const isTextNode = (node: NoteNode): node is FormattedText =>
  'text' in node;

export const isInlineElement = (
  element: NotabaseElement
): element is InlineElement => INLINE_TYPES.includes(element.type);

export const isVoidElement = (element: NotabaseElement) =>
  VOID_TYPES.includes(element.type);

export const isListType = (
  type: ElementType
): type is ElementType.BulletedList | ElementType.NumberedList =>
  type === ElementType.BulletedList || type === ElementType.NumberedList;

export const getNodeText = (node: NoteNode): string =>
  isTextNode(node) ? node.text : node.children.map(getNodeText).join('');

/** Goes through all of the nodes in the content, in reading order. */
export function* walkNodes(
  nodes: NoteNode[],
  parent?: NodeEntry['parent']
): Generator<NodeEntry> {
  for (const [index, node] of nodes.entries()) {
    const path = [...(parent?.path ?? []), index];
    yield { node, path, parent };
    if (!isTextNode(node)) {
      yield* walkNodes(node.children, { node, path, parent });
    }
  }
}
