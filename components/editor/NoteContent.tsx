import {
  memo,
  useEffect,
  useRef,
  type ComponentType,
  type ReactNode,
} from 'react';
import highlightElement from 'editor/highlightElement';
import {
  getNodeText,
  isInlineElement,
  isTextNode,
  isVoidElement,
  type NoteNode,
  type NotePath,
} from 'editor/nodes';
import type { NotabaseElement } from 'types/slate';
import EditorLeaf from './elements/EditorLeaf';
import type { NoteElementProps } from './elements/NoteElement';

type Props = {
  content: NoteNode[];
  elementComponent: ComponentType<NoteElementProps>;
  /** Scrolls to the node at this path and highlights it */
  highlightedPath?: NotePath;
  className?: string;
};

/** Shows a note, or a part of one, that can't be edited. */
function NoteContent(props: Props) {
  const {
    content,
    elementComponent: Element,
    highlightedPath,
    className = '',
  } = props;

  const highlightedRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (highlightedPath && highlightedRef.current) {
      return highlightElement(highlightedRef.current, false);
    }
  }, [highlightedPath]);

  const highlightedKey = highlightedPath?.join();
  const renderNodes = (
    nodes: NoteNode[],
    parentPath: NotePath = [],
    isInline = false
  ): ReactNode =>
    nodes.map((node, index) => {
      const path = [...parentPath, index];
      const key = path.join();
      const ref = key === highlightedKey ? highlightedRef : undefined;

      if (isTextNode(node)) {
        const isLast = index === nodes.length - 1;
        return (
          <EditorLeaf key={key} attributes={{ ref }} leaf={node}>
            {isLast ? renderLastText(node.text, nodes, isInline) : node.text}
          </EditorLeaf>
        );
      }

      return (
        <Element
          key={key}
          element={node}
          attributes={{ ref, dir: hasText(node) ? 'auto' : undefined }}
        >
          {isVoidElement(node)
            ? null
            : renderNodes(node.children, path, isInlineElement(node))}
        </Element>
      );
    });

  return (
    <div
      className={`wrap-break-word whitespace-pre-wrap ${className}`}
      contentEditable={false}
      translate="no"
    >
      {renderNodes(content)}
    </div>
  );
}

export default memo(NoteContent);

/** Returns true for blocks that contain text instead of other blocks. */
const hasText = (element: NotabaseElement) =>
  !isInlineElement(element) &&
  !isVoidElement(element) &&
  element.children.some((child) => isTextNode(child) || isInlineElement(child));

/**
 * Browsers don't give a height to an empty block, and don't show a line break
 * at the end of one, so both need another line break after them.
 */
const renderLastText = (
  text: string,
  siblings: NoteNode[],
  isInline: boolean
) => {
  if (!isInline && !siblings.some(getNodeText)) {
    return <br />;
  }
  return text.endsWith('\n') ? `${text}\n` : text;
};
