import { execSync } from 'child_process';
import { createClient } from '@supabase/supabase-js';
import { expect, type Locator, type Page } from '@playwright/test';
import user from '../fixtures/user.json';
import notes from '../fixtures/notes.json';

type Scope = Page | Locator;

/**
 * Creates a Supabase client that runs in the test process. Sessions are kept
 * in `storage`, which uses the same keys and values as the browser's
 * localStorage, so a session created here can be loaded into the page.
 */
export function createSupabaseClient(storage = new Map<string, string>()) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
    process.env.NEXT_PUBLIC_SUPABASE_KEY ?? '',
    {
      auth: {
        storage: {
          getItem: (key) => storage.get(key) ?? null,
          setItem: (key, value) => void storage.set(key, value),
          removeItem: (key) => void storage.delete(key),
        },
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    }
  );
}

/** Resets the database schema and seeds the test user. */
export function seedDatabase() {
  execSync('npm run db:seed', { stdio: 'pipe' });
}

/**
 * Signs in through the Supabase API. Returns the client, the user, and the
 * localStorage entries that hold the session.
 */
export async function signIn(email: string, password: string) {
  const storage = new Map<string, string>();
  const supabase = createSupabaseClient(storage);
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) {
    throw error;
  }
  return { supabase, user: data.user, storage: Object.fromEntries(storage) };
}

/** Loads a session from `signIn` into the page's localStorage. */
export async function loadSession(page: Page, storage: Record<string, string>) {
  await page.addInitScript((entries) => {
    for (const [key, value] of Object.entries(entries)) {
      // Don't overwrite a session the app has since refreshed
      if (window.localStorage.getItem(key) === null) {
        window.localStorage.setItem(key, value);
      }
    }
  }, storage);
}

/** Seeds the database, signs in, adds the test notes, then opens /app. */
export async function setup(page: Page) {
  // The app asks for confirmation before leaving a note with unsaved changes.
  // Accept it, as a user would.
  page.on('dialog', (dialog) => dialog.accept());

  seedDatabase();

  const {
    supabase,
    user: authUser,
    storage,
  } = await signIn(user.email, user.password);

  const { error } = await supabase
    .from('notes')
    .insert(notes.map((note) => ({ ...note, user_id: authUser.id })));
  if (error) {
    throw error;
  }

  await loadSession(page, storage);
  await page.goto('/app');
}

/** Opens a note's page and waits for its editor. */
export async function visitNote(page: Page, noteId: string) {
  await page.goto(`/app/note/${noteId}`);
  await expect(getEditor(page)).toBeVisible();
}

const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const exactly = (text: string) => new RegExp(`^${escapeRegExp(text)}$`);

/** The Slate editor element. */
export const getEditor = (scope: Scope) => scope.getByTestId('note-editor');

/**
 * A toast that contains `content`. Toastify doesn't support data attributes,
 * so this targets its class name.
 */
export const getToastByContent = (page: Page, content: string) =>
  page.locator('.Toastify__toast').filter({ hasText: content });

/** A note in the sidebar, by its exact title. */
export const getSidebarNoteLink = (page: Page, noteTitle: string) =>
  page.getByTestId('sidebar-note-link').filter({ hasText: exactly(noteTitle) });

/** The editable title of a note, by its exact title. */
export const getNoteTitle = (scope: Scope, noteTitle: string) =>
  scope.getByTestId('note-title').filter({ hasText: exactly(noteTitle) });

/** The page for a note, used to scope locators to that note. */
export const targetPage = (page: Page, noteTitle: string) =>
  getNoteTitle(page, noteTitle).locator('..');

/** Note link elements in the editor that contain `noteTitle`. */
export const getNoteLinkElement = (scope: Scope, noteTitle: string) =>
  scope.getByTestId('note-link-element').filter({ hasText: noteTitle });

/** A linked reference, by the title of the note it comes from. */
export const getLinkedReference = (scope: Scope, noteTitle: string) =>
  scope.getByTestId('linked-reference').getByText(noteTitle, { exact: true });

/** One element for each note in the linked references section. */
export const getNotesWithLinkedReferences = (scope: Scope) =>
  scope.getByTestId('linked-reference');

/** Each linked reference to a page. */
export const getLinkedReferences = (scope: Scope) =>
  scope.locator('[contenteditable="false"] [data-testid="note-link-element"]');

/**
 * Waits until the element's text content is exactly `text`. Unlike
 * `toHaveText`, this does not collapse whitespace.
 */
export const expectExactText = (locator: Locator, text: string) =>
  expect.poll(() => locator.textContent()).toBe(text);

/** The key that moves the cursor to the end of the line. */
export const END_OF_LINE_KEY =
  process.platform === 'darwin' ? 'Meta+ArrowRight' : 'End';

/**
 * Presses a key that moves the cursor, then waits for Slate to pick up the new
 * position. Slate reads cursor moves from selectionchange events, which it
 * throttles to one every 100ms, so a key pressed sooner can act on the old
 * position.
 */
export async function pressCursorKey(page: Page, key: string) {
  await page.keyboard.press(key);
  await page.waitForTimeout(150);
}

/** Focuses an editable element and moves the cursor to its start. */
export const moveCursorToStart = (locator: Locator) =>
  moveCursorToEdge(locator, 'start');

/** Focuses an editable element and moves the cursor to its end. */
export const moveCursorToEnd = (locator: Locator) =>
  moveCursorToEdge(locator, 'end');

async function moveCursorToEdge(locator: Locator, edge: 'start' | 'end') {
  await locator.evaluate((el, edge) => {
    (el as HTMLElement).focus();
    const selection = el.ownerDocument.getSelection();
    if (!selection) {
      throw new Error('No selection available');
    }
    selection.selectAllChildren(el);
    if (edge === 'start') {
      selection.collapseToStart();
    } else {
      selection.collapseToEnd();
    }
    // Let the browser move the cursor to the nearest real caret position,
    // so it doesn't stay on the element boundary, which Slate can't map
    selection.modify(
      'move',
      edge === 'start' ? 'backward' : 'forward',
      'documentboundary'
    );
    // The browser fires selectionchange asynchronously, which can be after the
    // next key press. Fire it now so Slate sees the new cursor position.
    el.ownerDocument.dispatchEvent(new Event('selectionchange'));
  }, edge);
}

/**
 * Selects the first occurrence of `text` inside the element. An empty string
 * collapses the selection to the start of the first text node.
 *
 * Based on https://github.com/cypress-io/cypress/issues/2839#issuecomment-447012818
 */
export async function setSelection(locator: Locator, text: string) {
  await locator.dispatchEvent('mousedown');
  await locator.evaluate((el, text) => {
    const walker = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode() as Text | null;
    while (node && !node.wholeText.includes(text)) {
      node = walker.nextNode() as Text | null;
    }
    if (!node) {
      throw new Error(`Could not find text "${text}"`);
    }

    const offset = node.wholeText.indexOf(text);
    const selection = el.ownerDocument.getSelection();
    selection?.removeAllRanges();
    selection?.setBaseAndExtent(node, offset, node, offset + text.length);
  }, text);
  await locator.dispatchEvent('mouseup');
  await locator.evaluate((el) =>
    el.ownerDocument.dispatchEvent(new Event('selectionchange'))
  );
}

/**
 * Pastes `data` into the element, by firing the events that a browser fires.
 * If the paste event isn't canceled, the browser follows it with a beforeinput
 * event, which is where Slate handles everything except for plain text.
 */
export async function paste(
  locator: Locator,
  data: string,
  type = 'text/plain'
) {
  await locator.evaluate(
    (el, { data, type }) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.setData(type, data);
      const init = { bubbles: true, cancelable: true };
      const shouldInsert = el.dispatchEvent(
        new ClipboardEvent('paste', { ...init, clipboardData: dataTransfer })
      );
      if (shouldInsert) {
        el.dispatchEvent(
          new InputEvent('beforeinput', {
            ...init,
            inputType: 'insertFromPaste',
            dataTransfer,
          })
        );
      }
    },
    { data, type }
  );
}
