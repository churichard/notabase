import { useEffect } from 'react';
import { Editor, Path } from 'slate';
import { ReactEditor } from 'slate-react';
import highlightElement from 'editor/highlightElement';

export default function useHighlightedPath(
  editor: Editor,
  highlightedPath: Path | undefined,
  darkMode: boolean
) {
  // If highlightedPath is defined, highlight the path
  useEffect(() => {
    if (!highlightedPath) {
      return;
    }

    try {
      const [node] = Editor.node(editor, highlightedPath);
      return highlightElement(ReactEditor.toDOMNode(editor, node), darkMode);
    } catch (e) {
      // Do nothing if an error occurs, which sometimes happens if the router changes before the editor does
    }
  }, [editor, highlightedPath, darkMode]);
}
