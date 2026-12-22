import { expect, test, type Page } from '@playwright/test';
import {
  getEditor,
  moveCursorToStart,
  setSelection,
  setup,
  visitNote,
} from 'e2e/support/helpers';

const NOTE_ID = '2c1f8ccd-42ad-4f94-ab7d-c36abb1328ca';

const tooltip = (page: Page) => page.getByRole('tooltip');

test.describe('tooltips', () => {
  test.beforeEach(async ({ page }) => {
    await setup(page);
    await visitNote(page, NOTE_ID);
  });

  test('should show while a button is hovered', async ({ page }) => {
    const button = page.getByTestId('note-menu-button');

    await button.hover();
    await expect(tooltip(page)).toHaveText('Options (export, import, etc.)');
    await expect(button.locator('span')).toHaveAccessibleDescription(
      'Options (export, import, etc.)'
    );

    await page.mouse.move(400, 400);
    await expect(tooltip(page)).toHaveCount(0);
  });

  test('should hide when the button is clicked', async ({ page }) => {
    const button = page.getByTestId('note-menu-button');

    await button.hover();
    await expect(tooltip(page)).toBeVisible();
    await button.click();
    await expect(tooltip(page)).toHaveCount(0);
    await expect(page.getByRole('menu')).toBeVisible();
  });

  test('should show on keyboard focus and hide on Escape', async ({ page }) => {
    await page.getByRole('button', { name: 'Notabase' }).focus();
    await page.keyboard.press('Tab');
    await expect(tooltip(page)).toHaveText('Collapse sidebar (Ctrl+\\)');
    await page.keyboard.press('Escape');
    await expect(tooltip(page)).toHaveCount(0);
  });

  test('should show over the formatting toolbar without closing it', async ({
    page,
  }) => {
    const editor = getEditor(page);
    await moveCursorToStart(editor);
    await page.keyboard.type('This is a test');
    await setSelection(editor, 'This is');

    await page.getByLabel('Bold', { exact: true }).hover();
    await expect(tooltip(page)).toHaveText('Bold (Ctrl+B)');
    await expect(page.getByTestId('editor-popover')).toBeVisible();
    await expect(editor).toBeFocused();
  });

  test('should show the title of a note link', async ({ page }) => {
    const editor = getEditor(page);
    await moveCursorToStart(editor);
    await page.keyboard.type('[[112');
    await page
      .getByTestId('editor-popover')
      .getByText('112', { exact: true })
      .click();

    const link = editor.getByTestId('note-link-element');
    await link.hover();
    await expect(tooltip(page)).toHaveText('112');

    await link.click();
    await expect(page).toHaveURL(/94975cb2-0a63-4acd-a6cc-3c849d88f51c/);
    await expect(tooltip(page)).toHaveCount(0);
  });
});
