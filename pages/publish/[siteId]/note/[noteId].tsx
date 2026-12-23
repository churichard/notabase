import { useCallback, useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import type { NotePath } from 'editor/nodes';
import { useStore } from 'lib/store';
import { queryParamToArray } from 'utils/url';
import usePrevious from 'utils/usePrevious';
import { isNewSite } from 'utils/publishedSite';
import supabase from 'lib/supabase';
import { Note as NoteType, PublishedSite, Visibility } from 'types/supabase';
import PublishNote from 'components/publish/PublishNote';
import PageLoading from 'components/PageLoading';
import getHighlightedPath from 'utils/getHighlightedPath';
import PublishFooter from 'components/publish/PublishFooter';
import NotePermissionError from 'components/NotePermissionError';

type Props = {
  site: PublishedSite | null;
};

export default function NotePage(props: Props) {
  const { site } = props;
  const siteId = site?.id;
  const router = useRouter();
  const {
    query: { noteId, stack: stackQuery },
  } = router;

  const [isPageLoaded, setIsPageLoaded] = useState(false);
  const [hasLoadError, setHasLoadError] = useState(false);

  const openNoteIds = useStore((state) => state.openNoteIds);
  const setOpenNoteIds = useStore((state) => state.setOpenNoteIds);
  const setNotes = useStore((state) => state.setNotes);
  const prevOpenNoteIds = usePrevious(openNoteIds);

  const pageTitle = useStore((state) => {
    if (!noteId || typeof noteId !== 'string' || !state.notes[noteId]?.title) {
      return 'Notabase';
    }
    return state.notes[noteId].title;
  });
  const isNotePublished = useStore(
    (state) => typeof noteId === 'string' && !!state.notes[noteId]
  );

  const [highlightedPath, setHighlightedPath] = useState<{
    index: number;
    path: NotePath;
  } | null>(null);

  const initData = useCallback(async () => {
    if (!noteId || typeof noteId !== 'string' || !siteId) {
      return;
    }

    const { data: notes, error } = await supabase.rpc('get_published_notes', {
      site_id: siteId,
    });

    if (error) {
      setHasLoadError(true);
      setIsPageLoaded(true);
      return;
    }

    const notesAsObj = notes.reduce<Record<NoteType['id'], NoteType>>(
      (acc, note) => {
        acc[note.id] = {
          ...note,
          content: note.content as NoteType['content'],
          user_id: '',
          visibility: Visibility.Public,
        };
        return acc;
      },
      {}
    );
    setNotes(notesAsObj);

    setIsPageLoaded(true);
  }, [noteId, siteId, setNotes]);

  useEffect(() => {
    initData();
  }, [initData]);

  // Initialize open notes and highlighted path
  useEffect(() => {
    if (!noteId || typeof noteId !== 'string') {
      return;
    }

    // Initialize open note ids
    const newOpenNoteIds = [noteId, ...queryParamToArray(stackQuery)];
    setOpenNoteIds(newOpenNoteIds);

    // We use router.asPath specifically so we handle any route change (even if asPath is the same)
    const newHighlightedPath = getHighlightedPath(router.asPath);
    setHighlightedPath(newHighlightedPath);
  }, [setOpenNoteIds, router, noteId, stackQuery]);

  useEffect(() => {
    // Scroll the last open note into view if:
    // 1. The last open note id has changed
    // 2. prevOpenNoteIds has length > 0 (ensures that this is not the first render)
    // 3. highlightedPath is not set (if it is, scrolling will be handled by the editor component)
    if (
      openNoteIds.length > 0 &&
      prevOpenNoteIds &&
      prevOpenNoteIds.length > 0 &&
      openNoteIds[openNoteIds.length - 1] !==
        prevOpenNoteIds[prevOpenNoteIds.length - 1] &&
      !highlightedPath
    ) {
      document
        .getElementById(openNoteIds[openNoteIds.length - 1])
        ?.scrollIntoView({
          behavior: 'smooth',
          inline: 'center',
        });
    }
  }, [openNoteIds, prevOpenNoteIds, highlightedPath]);

  if (!site) {
    return (
      <>
        <Head>
          <title>Not Found | Notabase</title>
          <meta name="robots" content="noindex" />
        </Head>
        <NotePermissionError className="flex h-screen flex-1 flex-col items-center justify-center p-4" />
      </>
    );
  }

  if (!isPageLoaded) {
    return <PageLoading />;
  }

  const isHiddenFromSearch =
    isNewSite(site.created_at) || (!isNotePublished && !hasLoadError);

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        {isHiddenFromSearch ? <meta name="robots" content="noindex" /> : null}
      </Head>
      <div className="flex flex-1 divide-x divide-gray-200 overflow-x-auto dark:divide-gray-700">
        {openNoteIds.length > 0
          ? openNoteIds.map((noteId, index) => (
              <PublishNote
                key={noteId}
                noteId={noteId}
                className="sticky left-0"
                highlightedPath={
                  highlightedPath?.index === index
                    ? highlightedPath.path
                    : undefined
                }
              />
            ))
          : null}
      </div>
      <PublishFooter />
    </>
  );
}
