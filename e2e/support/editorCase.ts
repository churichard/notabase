import { expect, type Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';
import user from '../fixtures/user.json';
import {
  type ContentNode,
  describeContent,
  getTexts,
  mapTexts,
} from './content';
import {
  getEditor,
  loadSession,
  seedDatabase,
  signIn,
  visitNote,
} from './helpers';

type Session = {
  supabase: SupabaseClient;
  userId: string;
  storage: Record<string, string>;
};

/**
 * Seeds the database and signs in. Tests that share a session each use their
 * own note, so this only has to run once per file.
 */
export async function startSession(): Promise<Session> {
  seedDatabase();
  const {
    supabase,
    user: authUser,
    storage,
  } = await signIn(user.email, user.password);
  return { supabase, userId: authUser.id, storage };
}

/** Creates a note and returns its id. */
export async function createNote(
  { supabase, userId }: Session,
  content: ContentNode[],
  title: string = crypto.randomUUID()
) {
  const id = crypto.randomUUID();
  const { error } = await supabase
    .from('notes')
    .insert({ id, user_id: userId, title, content });
  if (error) throw error;
  return id;
}

/** Returns the saved content of a note, once it contains `text`. */
export async function getSavedContent(
  page: Page,
  { supabase }: Session,
  noteId: string,
  text: string
) {
  // Skip the wait between an edit and its save
  await page.clock.fastForward(1000);

  let content: ContentNode[] = [];
  await expect
    .poll(async () => {
      const { data } = await supabase
        .from('notes')
        .select('content')
        .eq('id', noteId)
        .single();
      content = data?.content ?? [];
      return getTexts(content).join('');
    })
    .toContain(text);
  return describeContent(content);
}

/**
 * Opens a note with the given content. A `|` in the content is where the cursor
 * goes, and two of them select the text in between.
 */
export async function openNote(
  page: Page,
  session: Session,
  content: ContentNode[]
) {
  const noteId = await createNote(
    session,
    mapTexts(content, (text) => text.replaceAll('|', ''))
  );
  await page.clock.install();
  await loadSession(page, session.storage);
  await visitNote(page, noteId);

  const points = getTexts(content).flatMap((text) => {
    const parts = text.split('|');
    return parts.slice(0, -1).map((_, i) => ({
      text: parts.join(''),
      offset: parts.slice(0, i + 1).join('').length,
    }));
  });
  await selectText(page, points[0], points[1] ?? points[0]);
  return noteId;
}

type TextPoint = { text: string; offset: number };

/** Selects from one point to another. The text has to be unique in the note. */
async function selectText(page: Page, anchor: TextPoint, focus: TextPoint) {
  const editor = getEditor(page);
  await editor.evaluate(
    (el, points) => {
      (el as HTMLElement).focus();
      const [start, end] = points.map(({ text, offset }) => {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          if (walker.currentNode.textContent === text) {
            return { node: walker.currentNode, offset };
          }
        }
        throw new Error(`Could not find text "${text}"`);
      });
      document
        .getSelection()
        ?.setBaseAndExtent(start.node, start.offset, end.node, end.offset);
      document.dispatchEvent(new Event('selectionchange'));
    },
    [anchor, focus]
  );
  await expect(editor).toBeFocused();
  // The editor reads the selection at most once every 100ms
  await page.waitForTimeout(150);
}

/** Types text. Keys are in braces, such as `one{Enter}two`. */
export async function press(page: Page, keys: string) {
  for (const [, key, text] of keys.matchAll(/\{([^}]+)\}|([^{]+)/g)) {
    if (key) {
      await page.keyboard.press(key.replace('Mod', 'ControlOrMeta'));
    } else {
      await page.keyboard.type(text);
    }
  }
}
