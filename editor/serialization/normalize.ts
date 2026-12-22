import { MdastNode } from './types';

/**
 * This plugin normalizes the MdastNode format to conform to Notabase's slate schema.
 */
export default function normalize(node: MdastNode, source: string): MdastNode {
  return normalizeImages(
    normalizeCheckListItems(
      normalizeLists(joinSplitLists(keepUnsupportedNodes(node, source)))
    )
  );
}

const FLOW_PARENTS = ['root', 'blockquote', 'listItem'];
const UNSUPPORTED_BLOCKS = ['table', 'definition', 'footnoteDefinition'];
const UNSUPPORTED_INLINES = [
  'footnoteReference',
  'linkReference',
  'imageReference',
];

/**
 * Replaces nodes that Notabase doesn't have an element for, such as tables, with
 * their Markdown source, so that their content isn't lost. Wiki links keep their
 * source too, in case they don't link to a note.
 */
const keepUnsupportedNodes = (node: MdastNode, source: string): MdastNode => {
  if (!node.children) {
    return node;
  }

  const newChildren = node.children.map((child): MdastNode => {
    const type = child.type ?? '';
    const childSource = source.slice(
      child.position?.start.offset,
      child.position?.end.offset
    );
    const text: MdastNode = { type: 'text', value: childSource };

    if (UNSUPPORTED_BLOCKS.includes(type)) {
      return { type: 'paragraph', children: [text] };
    } else if (UNSUPPORTED_INLINES.includes(type)) {
      return text;
    } else if (type === 'wikiLink') {
      return { ...child, source: childSource };
    } else if (type === 'html' && FLOW_PARENTS.includes(node.type ?? '')) {
      return { type: 'paragraph', children: [child] };
    } else {
      return keepUnsupportedNodes(child, source);
    }
  });

  return { ...node, children: newChildren };
};

/**
 * Joins numbered lists that are split up by unindented bullets or code:
 *
 * 1. One
 * - Bullet
 * 2. Two
 *
 * Markdown treats this as three lists. Notabase numbers every list from 1, so the
 * numbers are only right if it's one list, with the bullets nested in it.
 */
const joinSplitLists = (node: MdastNode): MdastNode => {
  if (!node.children) {
    return node;
  }

  const newChildren: MdastNode[] = [];
  let list: { items: MdastNode[]; index: number; next: number } | null = null;
  let isJoined = false;

  // Moves the blocks after the list into its last item
  const nestBlocks = () => {
    if (!list) return;
    const blocks = newChildren.splice(list.index + 1);
    const lastItem = list.items[list.items.length - 1];
    lastItem.children = [...(lastItem.children ?? []), ...blocks];
  };

  for (const child of node.children.map(joinSplitLists)) {
    if (child.type === 'list' && child.ordered) {
      const items = (child.children ?? []).map((item) => ({ ...item }));
      if (list && child.start === list.next) {
        nestBlocks();
        list.items.push(...items);
        list.next += items.length;
        isJoined = true;
      } else {
        if (isJoined) nestBlocks();
        newChildren.push({ ...child, children: items });
        list = {
          items,
          index: newChildren.length - 1,
          next: (child.start ?? 1) + items.length,
        };
        isJoined = false;
      }
      continue;
    }

    if (child.type !== 'list' && child.type !== 'code') {
      if (isJoined) nestBlocks();
      list = null;
      isJoined = false;
    }
    newChildren.push(child);
  }
  if (isJoined) nestBlocks();

  return { ...node, children: newChildren };
};

/**
 * List items can only contain inline content. This function:
 * 1. Strips out paragraphs from list items, lifting their children up one level
 * 2. Moves other blocks, such as nested lists, after the list item
 */
const normalizeLists = (node: MdastNode): MdastNode => {
  if (!node.children) {
    return node;
  }

  if (node.type !== 'list') {
    return { ...node, children: node.children.map(normalizeLists) };
  }

  const newChildren: MdastNode[] = [];

  // Iterate through the children (list items) of the list
  for (const child of node.children) {
    const normalizedChild = normalizeLists(child);
    const inlines: MdastNode[] = [];
    const blocks: MdastNode[] = [];

    for (const nestedChild of normalizedChild.children ?? []) {
      if (nestedChild.type === 'paragraph' || nestedChild.type === 'heading') {
        const nestedInlines = nestedChild.children ?? [];
        // Keep each paragraph on its own line
        if (inlines.length > 0) {
          inlines.push({ type: 'break' });
        }
        inlines.push(...nestedInlines.filter((n) => n.type !== 'image'));
        blocks.push(...nestedInlines.filter((n) => n.type === 'image'));
      } else {
        blocks.push(nestedChild);
      }
    }

    if (inlines.length > 0 || blocks.length === 0) {
      newChildren.push({ ...normalizedChild, children: inlines });
    }
    newChildren.push(...blocks);
  }

  return { ...node, children: newChildren };
};

const isCheckListItem = (node: MdastNode): boolean => {
  return typeof node.checked === 'boolean';
};

/**
 * This function pulls checklist items out of lists (splitting the list)
 */
const normalizeCheckListItems = (node: MdastNode): MdastNode => {
  if (!node.children) {
    return node;
  }

  const newChildren = [];
  for (const child of node.children) {
    const normalizedChild = normalizeCheckListItems(child);

    if (!normalizedChild.children) {
      // No children, just push in normally
      newChildren.push(normalizedChild);
      continue;
    }

    if (normalizedChild.type === 'list') {
      const blocks: MdastNode[] = [];

      for (const listChild of normalizedChild.children) {
        if (isCheckListItem(listChild)) {
          // Checklist items should be pulled out
          blocks.push(listChild);
        } else {
          // Add a new block if it doesn't exist yet
          if (
            blocks.length <= 0 ||
            isCheckListItem(blocks[blocks.length - 1])
          ) {
            blocks.push({ ...normalizedChild, children: [] });
          }
          // Push in listChild at the same level
          blocks[blocks.length - 1].children?.push(listChild);
        }
      }

      newChildren.push(...blocks);
    } else {
      newChildren.push(normalizedChild);
    }
  }

  return { ...node, children: newChildren };
};

/**
 * This function splits images into their own block if necessary (splitting the parent node)
 */
const normalizeImages = (node: MdastNode): MdastNode => {
  if (!node.children) {
    return node;
  }

  const newChildren = [];

  for (const child of node.children) {
    const normalizedChild = normalizeImages(child); // Normalize child

    if (!normalizedChild.children) {
      // No children, just push in normally
      newChildren.push(normalizedChild);
      continue;
    }

    // Pull the image out into its own block if it's not the child of a list
    if (
      normalizedChild.type !== 'list' &&
      normalizedChild.children.some(
        (nestedChild) => nestedChild.type === 'image'
      )
    ) {
      const blocks: MdastNode[] = [];

      // Split children into separate blocks
      for (const nestedChild of normalizedChild.children) {
        if (nestedChild.type === 'image') {
          blocks.push(nestedChild);
        }
        // Nested child is a text node
        else {
          // Add a new block if it doesn't exist yet
          if (
            blocks.length <= 0 ||
            blocks[blocks.length - 1].type === 'image'
          ) {
            blocks.push({ type: normalizedChild.type, children: [] });
          }
          blocks[blocks.length - 1].children?.push(nestedChild);
        }
      }

      newChildren.push(...blocks);
    } else {
      newChildren.push(normalizedChild);
    }
  }

  return { ...node, children: newChildren };
};
