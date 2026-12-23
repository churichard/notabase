import { useEffect, useMemo } from 'react';
import Head from 'next/head';
import { getNodeText, isTextNode, walkNodes } from 'editor/nodes';
import { ElementType } from 'types/slate';
import type { GraphData } from 'components/ForceGraph';
import ForceGraph from 'components/ForceGraph';
import { useStore } from 'lib/store';
import { getAppLayout } from 'components/AppLayout';
import ErrorBoundary from 'components/ErrorBoundary';
import OpenSidebarButton from 'components/sidebar/OpenSidebarButton';
import loadBacklinkIndex from 'lib/api/loadBacklinkIndex';

export default function Graph() {
  const notes = useStore((state) => state.backlinkNotes);
  const isSidebarOpen = useStore((state) => state.isSidebarOpen);
  useEffect(() => {
    loadBacklinkIndex();
  }, []);

  // Compute graph data
  const graphData: GraphData = useMemo(() => {
    const data: GraphData = { nodes: [], links: [] };
    const notesArr = Object.values(notes);

    // Initialize linksByNoteId
    const linksByNoteId: Record<string, Set<string>> = {};
    for (const note of notesArr) {
      linksByNoteId[note.id] = new Set();
    }

    // Search for links in each note
    for (const note of notesArr) {
      for (const { node } of walkNodes(note.content)) {
        if (
          isTextNode(node) ||
          node.type !== ElementType.NoteLink ||
          !getNodeText(node) || // We ignore note links with empty link text
          !linksByNoteId[node.noteId] // The linked note doesn't exist
        ) {
          continue;
        }

        // Add the link to each note set
        linksByNoteId[note.id].add(node.noteId);
        linksByNoteId[node.noteId].add(note.id);
      }
    }

    // Create graph data
    for (const note of notesArr) {
      // Populate links
      const linkedNoteIds = linksByNoteId[note.id].values();
      const numOfLinks = linksByNoteId[note.id].size;
      for (const linkedNoteId of linkedNoteIds) {
        data.links.push({ source: note.id, target: linkedNoteId });
      }
      // Populate nodes
      data.nodes.push({
        id: note.id,
        name: note.title,
        radius: getRadius(numOfLinks),
      });
    }

    return data;
  }, [notes]);

  return (
    <>
      <Head>
        <title>Graph View | Notabase</title>
      </Head>
      <ErrorBoundary>
        {!isSidebarOpen ? (
          <OpenSidebarButton className="absolute left-0 top-0 z-10 mx-4 my-1" />
        ) : null}
        <ForceGraph data={graphData} className="flex-1" />
      </ErrorBoundary>
    </>
  );
}

Graph.getLayout = getAppLayout;

const getRadius = (numOfLinks: number) => {
  const MAX_RADIUS = 10;
  const BASE_RADIUS = 3;
  const LINK_MULTIPLIER = 0.5;
  return Math.min(BASE_RADIUS + LINK_MULTIPLIER * numOfLinks, MAX_RADIUS);
};
