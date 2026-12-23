import { expect, test, type Page } from '@playwright/test';
import { noteLink, p } from 'e2e/support/content';
import {
  createNote,
  getSavedContent,
  openNote,
  press,
  startSession,
} from 'e2e/support/editorCase';
import { getEditor, getToastByContent } from 'e2e/support/helpers';

// Requests that go through a service worker can't be intercepted
test.use({ serviceWorkers: 'block' });

const NOTES_URL = '**/rest/v1/notes?*';

let session: Awaited<ReturnType<typeof startSession>>;

test.beforeAll(async () => {
  session = await startSession();
});

/** Handles saves with `respond`, and leaves other requests alone. */
const onSave = (
  page: Page,
  respond: Parameters<Page['route']>[1]
): Promise<unknown> =>
  page.route(NOTES_URL, (route, request) =>
    request.method() === 'PATCH' ? respond(route, request) : route.fallback()
  );

const getRetryToast = (page: Page) =>
  getToastByContent(page, "Your changes couldn't be saved. Trying again…");

const getSidebarNote = (page: Page, title: string) =>
  page.getByTestId('sidebar-note-link').getByText(title, { exact: true });

const hasUnsavedChangesWarning = (page: Page) =>
  page.evaluate(
    () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
  );

test('retries a save that failed', async ({ page }) => {
  const noteId = await openNote(page, session, [p('one|')]);
  let failedSaves = 0;
  await onSave(page, async (route) => {
    failedSaves++;
    await route.fulfill({ status: 503, body: '{}' });
  });

  await press(page, ' two');
  await page.clock.runFor(1000);
  await expect(getRetryToast(page)).toBeVisible();
  expect(await hasUnsavedChangesWarning(page)).toBe(true);
  expect(failedSaves).toBe(1);

  await page.unroute(NOTES_URL);
  await page.clock.runFor(2000);
  expect(await getSavedContent(page, session, noteId, 'two')).toEqual([
    'p one two',
  ]);
  await page.clock.runFor(2000);
  await expect(getRetryToast(page)).toBeHidden();
  expect(await hasUnsavedChangesWarning(page)).toBe(false);
});

test('saves offline edits after coming back online', async ({
  page,
  context,
}) => {
  const noteId = await openNote(page, session, [p('one|')]);
  await context.setOffline(true);
  await press(page, ' two');
  await page.clock.runFor(1000);
  await expect(getRetryToast(page)).toBeVisible();
  await press(page, ' three');

  await context.setOffline(false);
  expect(await getSavedContent(page, session, noteId, 'three')).toEqual([
    'p one two three',
  ]);
});

test('keeps retrying after the note is closed', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept());
  const otherNoteId = await createNote(session, [p('other')], 'Other note');
  const noteId = await openNote(page, session, [p('one|')]);
  await onSave(page, (route) => route.abort());
  await press(page, ' two');
  await page.clock.runFor(1000);
  await expect(getRetryToast(page)).toBeVisible();

  await getSidebarNote(page, 'Other note').click();
  await page.waitForURL(`**/app/note/${otherNoteId}/`);
  await expect(getEditor(page)).toHaveText('other');

  await page.unroute(NOTES_URL);
  await page.clock.runFor(4000);
  await getSavedContent(page, session, noteId, 'one two');
});

test('sends one save at a time', async ({ page }) => {
  const noteId = await openNote(page, session, [p('one|')]);
  let active = 0;
  let maxActive = 0;
  let saves = 0;
  let release = () => {};
  await onSave(page, async (route) => {
    saves++;
    maxActive = Math.max(maxActive, ++active);
    // The first save is slower than the pause before the next one
    if (saves === 1) await new Promise<void>((resolve) => (release = resolve));
    active--;
    await route.continue();
  });

  await press(page, ' two');
  await page.clock.runFor(1000);
  await expect.poll(() => saves).toBe(1);
  await press(page, ' three');
  await page.clock.runFor(5000);
  // Give another save the time to get here
  await new Promise((resolve) => setTimeout(resolve, 500));
  expect(saves).toBe(1);

  release();
  await getSavedContent(page, session, noteId, 'two');
  await expect
    .poll(async () => {
      await page.clock.runFor(1000);
      return saves;
    })
    .toBe(2);
  expect(await getSavedContent(page, session, noteId, 'three')).toEqual([
    'p one two three',
  ]);
  expect(maxActive).toBe(1);
});

test('renaming a note keeps unsaved edits to a closed note that links to it', async ({
  page,
}) => {
  page.on('dialog', (dialog) => dialog.accept());
  const targetId = await createNote(session, [p('target')], 'Old name');
  const noteId = await openNote(page, session, [
    p('see ', noteLink(targetId, 'Old name'), ' one|'),
  ]);
  await onSave(page, (route, request) =>
    request.url().includes(noteId) ? route.abort() : route.fallback()
  );
  await press(page, ' two');
  await page.clock.runFor(1000);
  await expect(getRetryToast(page)).toBeVisible();

  await getSidebarNote(page, 'Old name').click();
  await page.waitForURL(`**/app/note/${targetId}/`);
  await expect(getEditor(page)).toHaveText('target');
  await page.getByTestId('note-title').fill('New name');
  await page.clock.runFor(1000);
  await expect
    .poll(async () => {
      const { data } = await session.supabase
        .from('notes')
        .select('title')
        .eq('id', targetId)
        .single();
      return data?.title;
    })
    .toBe('New name');

  await page.unroute(NOTES_URL);
  await expect
    .poll(async () => {
      await page.clock.runFor(10_000);
      return getSavedContent(page, session, noteId, 'one two');
    })
    .toEqual(['p see [[New name]] one two']);
});
