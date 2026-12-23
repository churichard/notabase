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

for (const path of ['/', '/pricing', '/login']) {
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
