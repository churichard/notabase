/*
The following was modified from the source code of remark-slate.

License (MIT)
WWWWWW||WWWWWW
 W W W||W W W
      ||
    ( OO )__________
     /  |           \
    /o o|    MIT     \
    \___/||_||__||_|| *
         || ||  || ||
        _||_|| _||_||
       (__|__|(__|__|
Copyright © 2020-present Jack Hanford, jackhanford@gmail.com

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the 'Software'), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED 'AS IS', WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
*/

import { Descendant, Text } from 'slate';
import { ElementType, Mark } from 'types/slate';
import { createNodeId } from 'editor/plugins/withNodeId';
import { MdastNode } from './types';

export type OptionType = {
  /**
   * Returns the id of the note that a wiki link links to. If there isn't one, then
   * the link is kept as text. By default, all links are kept without a note id.
   */
  getNoteId?: (noteTitle: string) => string | undefined;
};

/** Converts a Markdown node to Slate nodes. */
export default function deserialize(
  node: MdastNode,
  opts?: OptionType
): Descendant[] {
  const nodes = toSlate(node, opts);
  return Array.isArray(nodes) ? nodes : [nodes];
}

const toSlate = (
  node: MdastNode,
  opts?: OptionType
): Descendant | Descendant[] => {
  const deserializedChildren = (node.children ?? []).flatMap((child) =>
    deserialize(child, opts)
  );
  const children: Descendant[] =
    deserializedChildren.length > 0 ? deserializedChildren : [{ text: '' }];

  switch (node.type) {
    case 'heading':
      if (node.depth === 1) {
        return { id: createNodeId(), type: ElementType.HeadingOne, children };
      } else if (node.depth === 2) {
        return { id: createNodeId(), type: ElementType.HeadingTwo, children };
      } else {
        return { id: createNodeId(), type: ElementType.HeadingThree, children };
      }

    case 'list':
      return {
        id: createNodeId(),
        type: node.ordered
          ? ElementType.NumberedList
          : ElementType.BulletedList,
        children,
      };

    case 'listItem': {
      const checked = node.checked;
      if (typeof checked === 'boolean') {
        return {
          id: createNodeId(),
          type: ElementType.CheckListItem,
          checked,
          children,
        };
      } else {
        return { id: createNodeId(), type: ElementType.ListItem, children };
      }
    }

    case 'paragraph':
      return { id: createNodeId(), type: ElementType.Paragraph, children };

    case 'link':
      return {
        id: createNodeId(),
        type: ElementType.ExternalLink,
        url: node.url ?? '',
        children,
      };
    case 'wikiLink': {
      const noteTitle = node.value?.split('/').pop() ?? ''; // Handle pathnames by removing the last slash and everything before it
      const noteId = opts?.getNoteId?.(noteTitle);
      if (opts?.getNoteId && !noteId) {
        return { text: node.source ?? '' };
      }
      // Note ids are added later if there isn't a getNoteId option
      // oxlint-disable-next-line typescript/ban-ts-comment
      // @ts-ignore
      return {
        id: createNodeId(),
        type: ElementType.NoteLink,
        noteTitle,
        ...(noteId ? { noteId } : {}),
        ...(node.data?.alias && node.data.alias !== node.value
          ? { customText: node.data.alias }
          : {}),
        children: [{ text: noteTitle }],
      };
    }

    case 'image':
      return {
        id: createNodeId(),
        type: ElementType.Image,
        children: [{ text: '' }],
        url: node.url ?? '',
        caption: node.alt,
      };
    case 'blockquote':
      return { id: createNodeId(), type: ElementType.Blockquote, children };
    case 'code':
      return {
        id: createNodeId(),
        type: ElementType.CodeBlock,
        // language: node.lang,
        children: [{ text: node.value ?? '' }],
      };

    case 'html':
      return { text: node.value?.replace(/<br>|<br\/>/g, '\n') || '' };

    case 'break':
      return { text: '\n' };

    case 'emphasis':
      return addMark(children, Mark.Italic);
    case 'strong':
      return addMark(children, Mark.Bold);
    case 'delete':
      return addMark(children, Mark.Strikethrough);
    case 'inlineCode':
      return { [Mark.Code]: true, text: node.value ?? '' };
    case 'thematicBreak':
      return {
        id: createNodeId(),
        type: ElementType.ThematicBreak,
        children: [{ text: '' }],
      };

    case 'text':
    default:
      return { text: node.value || '' };
  }
};

/** Adds a mark to all of the text in the nodes, including the text of links. */
const addMark = (nodes: Descendant[], mark: Mark): Descendant[] =>
  nodes.map((node) =>
    Text.isText(node)
      ? { ...node, [mark]: true }
      : ({ ...node, children: addMark(node.children, mark) } as Descendant)
  );
