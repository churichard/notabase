import { useCallback, useEffect } from 'react';
import Fuse from 'fuse.js';
import { Notes, store } from 'lib/store';
import { isTextNode, walkNodes, type NoteNode } from 'editor/nodes';
import { ElementType } from 'types/slate';
import loadBacklinkIndex from 'lib/api/loadBacklinkIndex';

type FuseDatum = string;

type NoteSearchOptions = {
  numOfResults?: number;
};

export default function useTagSearch({
  numOfResults = -1,
}: NoteSearchOptions = {}) {
  useEffect(() => {
    loadBacklinkIndex();
  }, []);
  const search = useCallback(
    (searchText: string) => {
      const fuse = initFuse(store.getState().backlinkNotes);
      return fuse.search(searchText, { limit: numOfResults });
    },
    [numOfResults]
  );
  return search;
}

// Initializes Fuse
const initFuse = (notes: Notes) => {
  const fuseData = getFuseData(notes);
  return new Fuse<FuseDatum>(fuseData, {
    ignoreLocation: true,
    threshold: 0.1,
  });
};

// Returns the data that should be passed in when instantiating the Fuse client.
const getFuseData = (notes: Notes): FuseDatum[] => {
  const set = Object.values(notes).reduce<Set<FuseDatum>>((acc, currNote) => {
    for (const tag of getTags(currNote.content)) {
      acc.add(tag);
    }
    return acc;
  }, new Set());
  return Array.from(set);
};

const getTags = (content: NoteNode[]): string[] => {
  const result: string[] = [];
  for (const { node } of walkNodes(content)) {
    if (!isTextNode(node) && node.type === ElementType.Tag) {
      result.push(node.name);
    }
  }
  return result;
};
