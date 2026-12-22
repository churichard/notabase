import { expect, test, type Page } from '@playwright/test';
import notes from 'e2e/fixtures/notes.json';
import {
  getEditor,
  getSidebarNoteLink,
  moveCursorToStart,
  setup,
  visitNote,
} from 'e2e/support/helpers';

const getNoteId = (title: string) =>
  notes.find((note) => note.title === title)?.id ?? '';

const BLANK_NOTE_ID = getNoteId('Test');

const menuItem = (page: Page, name: string) =>
  page.getByRole('menuitem', { name, exact: true });

const moveToInput = (page: Page) =>
  page.getByPlaceholder('Search note to move to');

const optionsMenuButton = (page: Page) => page.getByTestId('note-menu-button');

const accountMenuButton = (page: Page) =>
  page.getByRole('button', { name: 'Notabase' });

test.describe('menus', () => {
  test.beforeEach(async ({ page }) => {
    await setup(page);
    await visitNote(page, BLANK_NOTE_ID);
  });

  test('should close on Escape and return focus to the button', async ({
    page,
  }) => {
    await optionsMenuButton(page).click();
    await expect(menuItem(page, 'Export All')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(menuItem(page, 'Export All')).toHaveCount(0);
    await expect(optionsMenuButton(page)).toBeFocused();
  });

  test('should close when the page is clicked', async ({ page }) => {
    await optionsMenuButton(page).click();
    await expect(menuItem(page, 'Export All')).toBeVisible();

    await page.mouse.click(700, 600);
    await expect(menuItem(page, 'Export All')).toHaveCount(0);
  });

  test('should only close the menu when the page behind it is clicked on mobile', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await visitNote(page, BLANK_NOTE_ID);
    await page.getByLabel('Open sidebar').click();
    await accountMenuButton(page).click();
    await expect(menuItem(page, 'Sign out')).toBeVisible();

    await page.mouse.click(350, 600);
    await expect(menuItem(page, 'Sign out')).toHaveCount(0);
    await expect(getSidebarNoteLink(page, '221')).toBeInViewport();
  });

  test('should move focus to the dialog that a menu item opens', async ({
    page,
  }) => {
    await optionsMenuButton(page).focus();
    await page.keyboard.press('Enter');
    await expect(menuItem(page, 'Import')).toBeFocused();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');

    await expect(moveToInput(page)).toBeFocused();
    await page.keyboard.type('421');
    await expect(moveToInput(page)).toHaveValue('421');

    await page.keyboard.press('Escape');
    await expect(moveToInput(page)).toHaveCount(0);
  });

  test('should open a sidebar note menu without opening the note', async ({
    page,
  }) => {
    const row = getSidebarNoteLink(page, '221').locator('../..');
    await row.hover();
    await row.getByRole('button').last().click();
    await menuItem(page, 'Move to').click();

    await expect(moveToInput(page)).toBeFocused();
    await moveToInput(page).fill('421');
    await expect(moveToInput(page)).toHaveValue('421');
    await expect(page).toHaveURL(new RegExp(BLANK_NOTE_ID));
  });

  test('should sort the notes', async ({ page }) => {
    const firstNote = page.getByTestId('sidebar-note-link').first();
    await expect(firstNote).toHaveText('001=>111');

    await page.locator('.tabler-icon-sort-descending').click();
    await page.getByText('Title (Z-A)', { exact: true }).click();

    await expect(firstNote).not.toHaveText('001=>111');
    await expect(page.getByText('Title (Z-A)', { exact: true })).toHaveCount(0);
  });

  test('should collapse the sidebar without opening the account menu', async ({
    page,
  }) => {
    const link = getSidebarNoteLink(page, '221');
    await page.locator('.tabler-icon-chevrons-left').click();
    await expect(link).toHaveCount(0);

    await page.getByLabel('Open sidebar').click();
    await expect(link).toBeVisible();
    await expect(menuItem(page, 'Sign out')).toHaveCount(0);
  });

  test('should follow dark mode', async ({ page }) => {
    await accountMenuButton(page).click();
    await menuItem(page, 'Settings & Billing').click();
    await page.locator('label[for=toggle]').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('label[for=toggle]')).toHaveCount(0);

    await optionsMenuButton(page).click();
    const menu = page.getByTestId('note-menu-button-dropdown');
    await expect(menu).toBeVisible();
    const red = await menu.evaluate((el) => {
      const canvas = document.createElement('canvas').getContext('2d');
      if (!canvas) {
        throw new Error('No canvas context');
      }
      canvas.fillStyle = getComputedStyle(el).backgroundColor;
      canvas.fillRect(0, 0, 1, 1);
      return canvas.getImageData(0, 0, 1, 1).data[0];
    });
    expect(red).toBeLessThan(100);
  });

  test('should change a block from the keyboard without editing its text', async ({
    page,
  }) => {
    const editor = getEditor(page);
    await moveCursorToStart(editor);
    await page.keyboard.type('Some text');

    await page.getByTestId('dropdown-button').first().click();
    await expect(menuItem(page, 'Add block below')).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');

    await expect(menuItem(page, 'Add block below')).toHaveCount(0);
    await expect(editor.locator('h1')).toHaveText('Some text');
  });

  test('should keep the publish menu open while its options change', async ({
    page,
  }) => {
    await page.getByTestId('publish-menu-button').click();
    const menu = page.getByTestId('publish-menu');
    const checkbox = menu.getByRole('checkbox');

    await menu.getByText('Include all nested notes').click();
    await expect(checkbox).toBeChecked();
    await checkbox.focus();
    await page.keyboard.press('Space');
    await expect(checkbox).not.toBeChecked();
  });

  test('should list the references to a block', async ({ page }) => {
    await visitNote(page, getNoteId('Block Reference Test'));

    const button = getEditor(page).getByRole('button', {
      name: '1',
      exact: true,
    });
    await button.click();
    const references = page.getByText('1 Block References');
    await expect(references).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(references).toHaveCount(0);
  });
});
