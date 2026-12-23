import { Descendant, Text } from 'slate';
import { createNodeId } from 'editor/plugins/withNodeId';
import { ElementType } from 'types/slate';

const isLoose = (node: Descendant) =>
  Text.isText(node) ||
  node.type === ElementType.ExternalLink ||
  node.type === ElementType.NoteLink ||
  node.type === ElementType.Tag;

const isEmptyText = (node: Descendant) => Text.isText(node) && node.text === '';

/**
 * Slate only allows blocks at the top level of a note, and deletes any text or
 * inline elements there as soon as the note is edited. This puts them in
 * paragraphs instead. Returns the same array if there is nothing to wrap.
 */
const wrapLooseText = (content: Descendant[]): Descendant[] => {
  if (!content.some((node) => isLoose(node) && !isEmptyText(node))) {
    return content;
  }

  const blocks: Descendant[] = [];
  let line: Descendant[] = [];

  const endLine = () => {
    if (!line.every(isEmptyText)) {
      blocks.push({
        id: createNodeId(),
        type: ElementType.Paragraph,
        children: line,
      });
    }
    line = [];
  };

  for (const node of content) {
    if (isLoose(node)) {
      line.push(node);
    } else {
      endLine();
      blocks.push(node);
    }
  }
  endLine();

  return blocks;
};

export default wrapLooseText;
