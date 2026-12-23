import { expect, test, type Page } from '@playwright/test';
import { getEditor, setup } from './support/helpers';

// An attribute that the editor library sets, so it's in the library's code
const EDITOR_CODE = 'data-slate-node';

// The service worker downloads the code of every page in the background
test.use({ serviceWorkers: 'block' });

/** Loads a page and returns whether it downloaded the editor library. */
async function downloadsEditor(page: Page, load: () => Promise<unknown>) {
  const scripts: Promise<string>[] = [];
  page.on('response', (response) => {
    if (response.request().resourceType() === 'script') {
      scripts.push(response.text());
    }
  });
  await load();
  await page.waitForLoadState('networkidle');
  return (await Promise.all(scripts)).some((code) =>
    code.includes(EDITOR_CODE)
  );
}

// This site doesn't exist, but its page has the same code as one that does
const PUBLISHED_PAGE =
  '/publish/5a3c1a0e-7f0b-4c55-9f0c-0d6f3d1f0b01/note/5a3c1a0e-7f0b-4c55-9f0c-0d6f3d1f0b02';

for (const path of ['/', '/pricing', '/login', PUBLISHED_PAGE]) {
  test(`${path} doesn't download the editor`, async ({ page }) => {
    expect(await downloadsEditor(page, () => page.goto(path))).toBe(false);
  });
}

test('the app downloads the editor', async ({ page }) => {
  const load = async () => {
    await setup(page);
    await expect(getEditor(page)).toBeVisible();
  };
  expect(await downloadsEditor(page, load)).toBe(true);
});
