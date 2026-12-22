import { Descendant, Editor, Element, Node, Text, Transforms } from 'slate';
import { jsx } from 'slate-hyperscript';
import { toast } from 'react-toastify';
import { ElementType, Mark } from 'types/slate';
import { PickPartial } from 'types/utils';
import { isTextType } from 'editor/checks';
import { normalizeInlineImages } from 'editor/normalizeInlineImages';

const ELEMENT_TAGS: Record<
  string,
  (el: HTMLElement) => PickPartial<Element, 'id' | 'children'>
> = {
  A: (el: HTMLElement) => ({
    type: ElementType.ExternalLink,
    url: el.getAttribute('href') ?? '',
  }),
  BLOCKQUOTE: () => ({ type: ElementType.Blockquote }),
  H1: () => ({ type: ElementType.HeadingOne }),
  H2: () => ({ type: ElementType.HeadingTwo }),
  H3: () => ({ type: ElementType.HeadingThree }),
  H4: () => ({ type: ElementType.HeadingThree }),
  H5: () => ({ type: ElementType.HeadingThree }),
  H6: () => ({ type: ElementType.HeadingThree }),
  IMG: (el: HTMLElement) => ({
    type: ElementType.Image,
    url: el.getAttribute('src') ?? '',
    caption: el.getAttribute('alt') ?? undefined,
  }),
  LI: () => ({ type: ElementType.Paragraph }),
  P: () => ({ type: ElementType.Paragraph }),
  PRE: () => ({ type: ElementType.CodeBlock }),
};

const LIST_TAGS: Record<
  string,
  ElementType.BulletedList | ElementType.NumberedList
> = {
  OL: ElementType.NumberedList,
  UL: ElementType.BulletedList,
};

// COMPAT: `B` is omitted here because Google Docs uses `<b>` in weird ways.
const TEXT_TAGS: Record<
  string,
  (el: HTMLElement) => Partial<Record<Mark, boolean>>
> = {
  CODE: () => ({ [Mark.Code]: true }),
  DEL: () => ({ [Mark.Strikethrough]: true }),
  EM: () => ({ [Mark.Italic]: true }),
  I: () => ({ [Mark.Italic]: true }),
  S: () => ({ [Mark.Strikethrough]: true }),
  STRONG: () => ({ [Mark.Bold]: true }),
  U: () => ({ [Mark.Underline]: true }),
  MARK: () => ({ [Mark.Highlight]: true }),
};

type DeserializedNode = Array<Node | string> | string | null;

const BLOCK_SELECTOR = [
  'div',
  ...Object.keys(LIST_TAGS),
  ...Object.keys(ELEMENT_TAGS).filter((tag) => tag !== 'A'),
]
  .join(',')
  .toLowerCase();

// Elements that can only contain text
const TEXT_ONLY_SELECTOR = [
  'a,h1,h2,h3,h4,h5,h6,p,pre',
  ...Object.keys(TEXT_TAGS),
]
  .join(',')
  .toLowerCase();

const isHtmlElement = (node: ChildNode | null): node is HTMLElement =>
  node?.nodeType === 1;

/**
 * Returns true if there is text next to the node on the same line, before the
 * start or end of the block that the node is in.
 */
const hasAdjacentText = (
  node: ChildNode,
  direction: 'previousSibling' | 'nextSibling',
  { skipLineBreaks = false } = {}
): boolean => {
  for (let sibling = node[direction]; sibling; sibling = sibling[direction]) {
    if (isHtmlElement(sibling)) {
      if (sibling.nodeName === 'BR') {
        if (skipLineBreaks) continue;
        return false;
      }
      if (
        sibling.matches(BLOCK_SELECTOR) ||
        sibling.querySelector(BLOCK_SELECTOR)
      ) {
        return false;
      }
    }
    if (sibling.nodeType !== 8 && sibling.textContent?.trim()) return true;
  }

  const parent = node.parentElement;
  return (
    !!parent &&
    !parent.matches(`body,${BLOCK_SELECTOR}`) &&
    hasAdjacentText(parent, direction, { skipLineBreaks })
  );
};

const isBetweenText = (node: ChildNode): boolean =>
  hasAdjacentText(node, 'previousSibling', { skipLineBreaks: true }) &&
  hasAdjacentText(node, 'nextSibling', { skipLineBreaks: true });

/** Returns true if line breaks in the HTML source are visible on the page. */
const preservesNewlines = (el: HTMLElement | null): boolean => {
  if (!el) return false;
  const whiteSpace = el
    .getAttribute('style')
    ?.match(/white-space(?:-collapse)?\s*:\s*([\w-]+)/i)?.[1];
  if (whiteSpace) return /^(pre|break-spaces)/i.test(whiteSpace);
  return el.nodeName === 'PRE' || preservesNewlines(el.parentElement);
};

const deserializeText = (node: ChildNode): string | null => {
  const text = node.textContent ?? '';

  if (preservesNewlines(node.parentElement)) {
    const isBlankLine = !text.trim() && text.includes('\n');
    return isBlankLine && !isBetweenText(node) ? null : text;
  }

  // Line breaks in the source are shown as a space, or as nothing if they are at
  // the start or end of a line
  const collapsedText = text.replace(
    /[ \t\r\n]*[\r\n][ \t\r\n]*/g,
    (whitespace, offset: number) => {
      const isAtLineStart =
        offset === 0 && !hasAdjacentText(node, 'previousSibling');
      const isAtLineEnd =
        offset + whitespace.length === text.length &&
        !hasAdjacentText(node, 'nextSibling');
      return isAtLineStart || isAtLineEnd ? '' : ' ';
    }
  );
  return collapsedText || null;
};

const isBlock = (node: Node | string): node is Element =>
  Element.isElement(node) && node.type !== ElementType.ExternalLink;

const deserializeChildren = (el: HTMLElement): Array<Node | string> =>
  Array.from(el.childNodes as NodeListOf<HTMLElement>)
    .map(deserialize)
    .filter((child): child is Exclude<DeserializedNode, null> => child !== null)
    .flat();

/**
 * Trims whitespace around the text of a list item, such as line breaks and
 * indentation in the HTML.
 */
const trimListItemText = (nodes: Array<Node | string>) =>
  nodes
    .map((node, i) => {
      if (typeof node !== 'string') return node;
      const text = i === 0 ? node.trimStart() : node;
      const next = nodes[i + 1];
      return next === undefined || isBlock(next) ? text.trimEnd() : text;
    })
    .filter((node) => node !== '');

/**
 * Creates a list item from the deserialized contents of an <li>. List items can
 * only contain inline content, so paragraphs and headings are unwrapped, and
 * other blocks (such as nested lists) are placed after the list item.
 */
const createListItem = (children: Array<Node | string>): Node[] => {
  const inlines: Array<Node | string> = [];
  const blocks: Node[] = [];
  let needsLineBreak = false;

  const addChild = (child: Node | string) => {
    if (!isBlock(child)) {
      if (Text.isText(child) && !child.text) return;
      if (needsLineBreak) inlines.push('\n');
      needsLineBreak = false;
      inlines.push(child);
      return;
    }

    // Keep the text before and after a block on separate lines
    needsLineBreak = inlines.length > 0;
    if (isTextType(child.type)) {
      child.children.forEach(addChild);
    } else {
      blocks.push(child);
    }
    needsLineBreak = inlines.length > 0;
  };
  trimListItemText(children).forEach(addChild);

  if (inlines.length === 0 && blocks.length > 0) return blocks;
  return [jsx('element', { type: ElementType.ListItem }, inlines), ...blocks];
};

const deserializeList = (el: HTMLElement): DeserializedNode => {
  const children = Array.from(el.childNodes as NodeListOf<HTMLElement>).flatMap(
    (child) => {
      if (child.nodeName === 'LI') {
        return createListItem(deserializeChildren(child));
      }
      // Some apps, like Google Docs, put nested lists directly inside of a list
      const content = trimListItemText([deserialize(child) ?? []].flat());
      return content.length > 0 ? createListItem(content) : [];
    }
  );

  return children.length > 0
    ? [jsx('element', { type: LIST_TAGS[el.nodeName] }, children)]
    : null;
};

export const deserialize = (el: HTMLElement): DeserializedNode => {
  if (el.nodeType === 3) {
    return deserializeText(el);
  } else if (el.nodeType !== 1) {
    return null;
  } else if (el.nodeName === 'BR') {
    // Browsers don't show a line break at the start or end of a block
    return isBetweenText(el) ? '\n' : null;
  }

  const { nodeName } = el;
  if (LIST_TAGS[nodeName]) {
    return deserializeList(el);
  }

  let parent = el;

  if (
    nodeName === 'PRE' &&
    el.childNodes[0] &&
    el.childNodes[0].nodeName === 'CODE'
  ) {
    parent = el.childNodes[0] as HTMLElement;
  }

  let children = deserializeChildren(parent);

  if (children.length === 0) {
    children = [{ text: '' }];
  }

  if (el.nodeName === 'BODY') {
    return jsx('fragment', {}, children);
  }

  if (ELEMENT_TAGS[nodeName]) {
    const attrs = ELEMENT_TAGS[nodeName](el);
    // oxlint-disable-next-line typescript/ban-ts-comment
    // @ts-ignore
    return jsx('element', attrs, children);
  }

  // Many apps use a <div> for each line of text
  if (
    nodeName === 'DIV' &&
    !el.querySelector(BLOCK_SELECTOR) &&
    !el.closest(TEXT_ONLY_SELECTOR)
  ) {
    const isEmpty = !el.textContent?.trim() && !el.querySelector('br');
    return isEmpty
      ? null
      : [jsx('element', { type: ElementType.Paragraph }, children)];
  }

  if (TEXT_TAGS[nodeName]) {
    const attrs = TEXT_TAGS[nodeName](el);
    return children.map((child) => jsx('text', attrs, child));
  }

  return children;
};

const withHtml = (editor: Editor) => {
  const { insertData } = editor;

  editor.insertData = (data) => {
    const html = data.getData('text/html');
    const isSlateFragment = data.types.includes('application/x-slate-fragment');

    // Only insert HTML if it doesn't come from a Slate editor.
    // We assume that if it comes from a Slate editor, then it's from our own,
    // so we want to preserve the original copy and paste behavior.
    // We can't currently differentiate between different editors; see https://github.com/ianstormtaylor/slate/issues/1024
    if (html && !isSlateFragment) {
      const parsed = new DOMParser().parseFromString(html, 'text/html');
      if (parsed.querySelector('img[src^="data:image/"]')) {
        const fragment = deserialize(parsed.body) as Descendant[];
        normalizeInlineImages(fragment)
          .then(({ content, numOfStrippedImages }) => {
            if (numOfStrippedImages > 0) {
              toast.warn(
                'Embedded images were removed. Image uploads are only available on the Pro plan.'
              );
            }
            if (content.length > 0) {
              Transforms.insertFragment(editor, content);
            }
          })
          .catch(() =>
            toast.error(
              'The pasted image could not be uploaded. Please try again.'
            )
          );
        return;
      }
      const fragment = deserialize(parsed.body) as Descendant[];
      Transforms.insertFragment(editor, fragment);
      return;
    }

    insertData(data);
  };

  return editor;
};

export default withHtml;
