import { useCallback, useEffect } from 'react';
import Fuse from 'fuse.js';
import { Notes, store } from 'lib/store';
import {
  getNodeText,
  isInlineElement,
  isTextNode,
  isVoidElement,
  walkNodes,
  type NoteNode,
  type NotePath,
} from 'editor/nodes';
import loadBacklinkIndex from 'lib/api/loadBacklinkIndex';

export type NoteBlock = { text: string; path: NotePath };

type FuseDatum = {
  id: string;
  title: string;
  blocks?: NoteBlock[];
};

type NoteSearchOptions = {
  numOfResults?: number;
  searchContent?: boolean;
  extendedSearch?: boolean;
};

export default function useNoteSearch({
  numOfResults = -1,
  searchContent = false,
  extendedSearch = false,
}: NoteSearchOptions = {}) {
  useEffect(() => {
    if (searchContent) loadBacklinkIndex();
  }, [searchContent]);
  const search = useCallback(
    (searchText: string) => {
      // Fuse returns every note for a blank query
      if (!searchText.trim()) return [];

      const fuse = initFuse(
        searchContent ? store.getState().backlinkNotes : store.getState().notes,
        searchContent,
        extendedSearch
      );
      return fuse.search(searchText, { limit: numOfResults });
    },
    [numOfResults, searchContent, extendedSearch]
  );
  return search;
}

// Initializes Fuse
const initFuse = (
  notes: Notes,
  searchContent: boolean,
  extendedSearch: boolean
) => {
  const fuseData = getFuseData(notes, searchContent);
  const keys = searchContent ? ['blocks.text'] : ['title'];
  return new Fuse<FuseDatum>(fuseData, {
    useExtendedSearch: extendedSearch,
    keys,
    ignoreLocation: true,
    ...(searchContent
      ? {
          includeMatches: true,
          threshold: 0,
          sortFn: (a, b) => a.idx - b.idx,
        }
      : { threshold: 0.1 }),
  });
};

// Returns the data that should be passed in when instantiating the Fuse client.
const getFuseData = (notes: Notes, searchContent: boolean): FuseDatum[] => {
  return Object.values(notes).map((note): FuseDatum => ({
    id: note.id,
    title: note.title,
    ...(searchContent ? { blocks: flattenContent(note.content) } : {}),
  }));
};

const isBlock = (node: NoteNode) => !isTextNode(node) && !isInlineElement(node);

const hasBlockInside = (node: NoteNode): boolean =>
  !isTextNode(node) &&
  !isVoidElement(node) &&
  node.children.some((child) => isBlock(child) || hasBlockInside(child));

// Flatten the content into individual lines, which are the innermost blocks
const flattenContent = (content: NoteNode[]): NoteBlock[] => {
  const result: NoteBlock[] = [];
  for (const { node, path } of walkNodes(content)) {
    if (isBlock(node) && !hasBlockInside(node)) {
      result.push({ text: getNodeText(node), path });
    }
  }
  return result;
};
