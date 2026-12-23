import { expect, test, type Page } from '@playwright/test';
import user from './fixtures/user.json';
import { getEditor, seedDatabase, setup } from './support/helpers';

const getWorkerStates = (page: Page) =>
  page.evaluate(async () => {
    const registrations = await navigator.serviceWorker.getRegistrations();
    return registrations.map((registration) => registration.active?.state);
  });

const expectWorkerToBeActive = (page: Page) =>
  expect
    .poll(() => getWorkerStates(page), { timeout: 20_000 })
    .toEqual(['activated']);

test.beforeEach(async ({ page }) => {
  await page.goto('/login');
  const buildId = await page.evaluate(
    () =>
      JSON.parse(document.getElementById('__NEXT_DATA__')!.innerText).buildId
  );
  test.skip(buildId === 'development', 'Only builds have a service worker');
});

for (const path of ['/', '/pricing', '/login', '/publish/site/note/note']) {
  test(`${path} doesn't install the service worker`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    expect(await getWorkerStates(page)).toEqual([]);
  });
}

test('signing in installs the service worker', async ({ page }) => {
  seedDatabase();
  await page.locator('input[type="email"]').fill(user.email);
  await page.locator('input[type="password"]').fill(user.password);
  await page.locator('button[type="submit"]').click();
  await expect(getEditor(page)).toBeVisible();
  await expectWorkerToBeActive(page);
});

test('app pages reload offline once they have been visited', async ({
  page,
  context,
}) => {
  await setup(page);
  await expect(getEditor(page)).toBeVisible();
  await expectWorkerToBeActive(page);
  // The worker saves a page when it's loaded through the worker
  await page.reload();
  await expect(getEditor(page)).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(getEditor(page)).toBeVisible();
  await page.goto('/app/graph');
  await expect(page.getByText("It looks like you're offline")).toBeVisible();
});

test('offers to reload when a new version is waiting', async ({ page }) => {
  // Another URL makes the browser treat this as an older worker
  await page.evaluate(() =>
    navigator.serviceWorker.register('/sw.js?old', { scope: '/app/' })
  );
  await expectWorkerToBeActive(page);
  await setup(page);
  const banner = page.getByRole('button', {
    name: 'A new version of Notabase',
  });
  await expect(banner).toBeVisible({ timeout: 20_000 });

  // The new worker is already waiting when the page loads this time
  await page.reload();
  await expect(banner).toBeVisible();

  await Promise.all([page.waitForEvent('load'), banner.click()]);
  await expect(getEditor(page)).toBeVisible();
  await expect(banner).toBeHidden();
  await expectWorkerToBeActive(page);
});
