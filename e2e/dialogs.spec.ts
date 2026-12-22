import { expect, test, type Page } from '@playwright/test';
import notes from 'e2e/fixtures/notes.json';
import {
  getEditor,
  getToastByContent,
  setup,
  visitNote,
} from 'e2e/support/helpers';

const NOTE_ID = notes.find((note) => note.title === 'Test')?.id ?? '';

const dialog = (page: Page, name: string) => page.getByRole('dialog', { name });

const openSettings = async (page: Page) => {
  await page.getByRole('button', { name: 'Notabase' }).click();
  await page.getByRole('menuitem', { name: 'Settings & Billing' }).click();
  await expect(dialog(page, 'Settings')).toBeVisible();
};

test.describe('dialogs', () => {
  test.beforeEach(async ({ page }) => {
    await setup(page);
    await visitNote(page, NOTE_ID);
  });

  test('should return focus to the button that opened it', async ({ page }) => {
    const button = page.getByRole('button', { name: 'Find or Create Note' });
    await button.click();
    await expect(page.getByPlaceholder('Find or create a note')).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(dialog(page, 'Find or create a note')).toHaveCount(0);
    await expect(button).toBeFocused();
  });

  test('should open and close with the keyboard shortcut', async ({ page }) => {
    await getEditor(page).click();
    await page.keyboard.press('ControlOrMeta+p');
    await expect(page.getByPlaceholder('Find or create a note')).toBeFocused();

    await page.keyboard.press('ControlOrMeta+p');
    await expect(dialog(page, 'Find or create a note')).toHaveCount(0);
  });

  test('should keep focus inside while it is open', async ({ page }) => {
    await openSettings(page);

    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      await expect(dialog(page, 'Settings').locator(':focus')).toHaveCount(1);
    }
  });

  test('should close when the page behind it is clicked', async ({ page }) => {
    await openSettings(page);
    await page.mouse.click(5, 5);
    await expect(dialog(page, 'Settings')).toHaveCount(0);
  });

  test('should stay open when a toast is dismissed', async ({ page }) => {
    await page.route('**/api/create-checkout-session/', (route) =>
      route.abort()
    );
    await openSettings(page);
    await dialog(page, 'Settings')
      .getByRole('button', { name: 'Billing' })
      .click();
    await dialog(page, 'Settings')
      .getByRole('button', { name: /upgrade/i })
      .first()
      .click();

    const toast = getToastByContent(page, 'Error creating checkout session');
    await toast.getByRole('button', { name: 'close' }).click();
    await expect(toast).toHaveCount(0);
    await expect(dialog(page, 'Settings')).toBeVisible();
  });

  test('should open from the publish popover and close with one Escape', async ({
    page,
  }) => {
    await page.getByTestId('publish-menu-button').click();
    await page.getByRole('button', { name: 'Upgrade to publish' }).click();
    await expect(dialog(page, 'Upgrade')).toBeVisible();
    await expect(dialog(page, 'Upgrade').locator(':focus')).toHaveCount(1);
    await expect(page.getByTestId('publish-menu')).toHaveCount(0);

    await page.keyboard.press('Escape');
    await expect(dialog(page, 'Upgrade')).toHaveCount(0);
  });
});
