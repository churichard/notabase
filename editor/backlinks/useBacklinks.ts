import { useEffect, useMemo } from 'react';
import {
  getNodeText,
  isTextNode,
  walkNodes,
  type NoteNode,
  type NotePath,
} from 'editor/nodes';
import { ElementType, type NotabaseElement } from 'types/slate';
import type { Notes } from 'lib/store';
import { useStore } from 'lib/store';
import useDebounce from 'utils/useDebounce';
import { caseInsensitiveStringEqual } from 'utils/string';
import loadBacklinkIndex from 'lib/api/loadBacklinkIndex';

const DEBOUNCE_MS = 1000;

export type BacklinkMatch = {
  /** The element that the match is directly inside of */
  lineElement: NotabaseElement;
  linePath: NotePath;
  path: NotePath;
};

export enum BacklinkType {
  Linked = 'linked',
  Unlinked = 'unlinked',
}

export type Backlink = {
  id: string;
  type: BacklinkType;
  title: string;
  matches: Array<BacklinkMatch>;
};

export default function useBacklinks(noteId: string) {
  useEffect(() => {
    loadBacklinkIndex();
  }, []);
  const [notes] = useDebounce(
    useStore((state) => state.backlinkNotes),
    DEBOUNCE_MS
  );

  const linkedBacklinks = useMemo(
    () => computeLinkedBacklinks(notes, noteId),
    [notes, noteId]
  );

  const unlinkedBacklinks = useMemo(
    () => computeUnlinkedBacklinks(notes, notes[noteId]?.title),
    [notes, noteId]
  );

  return { linkedBacklinks, unlinkedBacklinks };
}

/**
 * Searches the notes array for note links to the given noteId
 * and returns an array of the matches.
 */
export const computeLinkedBacklinks = (
  notes: Notes,
  noteId: string
): Backlink[] => {
  const result: Backlink[] = [];
  for (const note of Object.values(notes)) {
    const matches = computeLinkedMatches(note.content, noteId);
    if (matches.length > 0) {
      result.push({
        id: note.id,
        type: BacklinkType.Linked,
        title: note.title,
        matches,
      });
    }
  }
  return result;
};

/**
 * Searches the notes array for text matches to the given noteTitle
 * and returns an array of the matches.
 */
export const computeUnlinkedBacklinks = (
  notes: Notes,
  noteTitle: string | undefined
): Backlink[] => {
  if (!noteTitle) {
    return [];
  }

  const result: Backlink[] = [];
  for (const note of Object.values(notes)) {
    if (caseInsensitiveStringEqual(note.title, noteTitle)) {
      // We skip getting unlinked backlinks if the note titles are the same
      continue;
    }
    const matches = computeUnlinkedMatches(note.content, noteTitle);
    if (matches.length > 0) {
      result.push({
        id: note.id,
        type: BacklinkType.Unlinked,
        title: note.title,
        matches,
      });
    }
  }
  return result;
};

const computeLinkedMatches = (nodes: NoteNode[], noteId: string) => {
  const result: BacklinkMatch[] = [];
  for (const { node, path, parent } of walkNodes(nodes)) {
    if (
      parent &&
      !isTextNode(node) &&
      node.type === ElementType.NoteLink &&
      node.noteId === noteId &&
      getNodeText(node) // We ignore note links with empty link text
    ) {
      result.push({ lineElement: parent.node, linePath: parent.path, path });
    }
  }
  return result;
};

const computeUnlinkedMatches = (nodes: NoteNode[], noteTitle: string) => {
  const title = noteTitle.toLowerCase();
  const result: BacklinkMatch[] = [];
  for (const { node, path, parent } of walkNodes(nodes)) {
    // Skip matches that are part of a note link (those are linked matches)
    if (
      !parent ||
      !isTextNode(node) ||
      parent.node.type === ElementType.NoteLink
    ) {
      continue;
    }

    // We push once for each match in the string
    // This ensures that the calculated number of unlinked matches is accurate
    const numOfMatches = node.text.toLowerCase().split(title).length - 1;
    for (let i = 0; i < numOfMatches; i++) {
      result.push({ lineElement: parent.node, linePath: parent.path, path });
    }
  }
  return result;
};
