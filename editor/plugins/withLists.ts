import { Descendant, Editor, Element, Node, Range } from 'slate';
import { isListType } from 'editor/formatting';
import { ListElement } from 'types/slate';

const isList = (node: Node): node is ListElement =>
  Element.isElement(node) && isListType(node.type);

/**
 * Returns the items of a list. Copying from inside a nested list also copies
 * its parent lists, so lists that only wrap another list are skipped.
 */
const getListItems = (list: ListElement): Descendant[] => {
  const [firstChild] = list.children;
  return list.children.length === 1 && isList(firstChild)
    ? getListItems(firstChild)
    : list.children;
};

/**
 * Keeps lists intact when they are pasted
 */
const withLists = (editor: Editor) => {
  const { insertFragment } = editor;

  editor.insertFragment = (fragment, options) => {
    const at = options?.at ?? editor.selection;
    const isInsideList =
      !!at &&
      !!Editor.above(editor, {
        at: Range.isRange(at) ? Range.start(at) : at,
        match: isList,
      });

    // Add the items to the existing list instead of nesting another list in it
    const nodes = isInsideList
      ? fragment.flatMap<Node>((node) =>
          isList(node) ? getListItems(node) : [node]
        )
      : fragment;

    insertFragment(nodes, {
      // By default, Slate merges the first and last blocks into the surrounding
      // text, which leaves the other list items without a list. A list with a
      // single item can still be merged like any other block.
      shouldPreserve: (node) => isList(node) && node.children.length > 1,
      ...options,
    });
  };

  return editor;
};

export default withLists;
