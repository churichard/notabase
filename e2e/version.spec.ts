import { expect, test } from '@playwright/test';
import { p } from 'e2e/support/content';
import {
  getSavedContent,
  openNote,
  press,
  startSession,
} from 'e2e/support/editorCase';
import { getEditor } from 'e2e/support/helpers';

// Requests that go through a service worker can't be intercepted
test.use({ serviceWorkers: 'block' });

let session: Awaited<ReturnType<typeof startSession>>;

test.beforeAll(async () => {
  session = await startSession();
});

test('returns a version that the app accepts', async ({ page }) => {
  const response = page.waitForResponse('**/api/version/');
  await openNote(page, session, [p('one|')]);
  expect((await response).status()).toBe(200);
  expect((await response).headers()['cache-control']).toBe('no-store');
  await expect(getEditor(page)).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('saves changes and asks to reload when the tab is outdated', async ({
  page,
}) => {
  const noteId = await openNote(page, session, [p('one|')]);
  await page.route('**/api/version/', (route) =>
    route.fulfill({ json: { minVersion: 1000 } })
  );

  await page.clock.runFor(60_000);
  await press(page, ' two');
  await page.evaluate(() =>
    document.dispatchEvent(new Event('visibilitychange'))
  );
  const dialog = page.getByRole('dialog', { name: 'Reload Notabase' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();

  await page.unroute('**/api/version/');
  await Promise.all([
    page.waitForEvent('load'),
    dialog.getByRole('button', { name: 'Reload' }).click(),
  ]);
  await expect(getEditor(page)).toHaveText('one two');
  await expect(dialog).toBeHidden();
  expect(await getSavedContent(page, session, noteId, 'two')).toEqual([
    'p one two',
  ]);
});
