import { expect, test, type Page } from '@playwright/test';
import {
  getEditor,
  moveCursorToStart,
  setSelection,
  setup,
  visitNote,
} from 'e2e/support/helpers';

const NOTE_ID = '2c1f8ccd-42ad-4f94-ab7d-c36abb1328ca';

const popover = (page: Page) => page.getByTestId('editor-popover');

test.describe('editor popovers', () => {
  test.beforeEach(async ({ page }) => {
    await setup(page);
    await visitNote(page, NOTE_ID);
    await moveCursorToStart(getEditor(page));
  });

  test('should link to a note while typing', async ({ page }) => {
    const editor = getEditor(page);

    await page.keyboard.type('see [[11');
    await expect(popover(page).getByText('111', { exact: true })).toBeVisible();
    // The popover follows the text without taking the focus
    await expect(editor).toBeFocused();
    await page.keyboard.type('2');
    await expect(popover(page).getByText('111', { exact: true })).toHaveCount(
      0
    );

    await page.keyboard.press('Enter');
    await expect(popover(page)).toHaveCount(0);
    await expect(editor.getByTestId('note-link-element')).toHaveText('112');

    await page.keyboard.type(' again');
    await expect(editor).toContainText(/see .*112.* again/);
  });

  test('should close on Escape and leave the typed text alone', async ({
    page,
  }) => {
    const editor = getEditor(page);

    await page.keyboard.type('[[11');
    await expect(popover(page)).toBeVisible();
    await page.keyboard.press('Escape');

    await expect(popover(page)).toHaveCount(0);
    await expect(editor).toBeFocused();
    await page.keyboard.type('x');
    await expect(editor).toContainText('[[11x');
  });

  test('should close as soon as the page is pressed', async ({ page }) => {
    await page.keyboard.type('[[11');
    await expect(popover(page)).toBeVisible();

    // Before the mouse is released, so that dragging selects the page's text
    await page.getByText('Linked References').first().hover();
    await page.mouse.down();
    await expect(popover(page)).toHaveCount(0);
    await page.mouse.up();
  });

  test('should pick a note with the mouse', async ({ page }) => {
    const editor = getEditor(page);

    await page.keyboard.type('[[11');
    await popover(page).getByText('112', { exact: true }).click();

    await expect(editor.getByTestId('note-link-element')).toHaveText('112');
    await page.keyboard.type(' done');
    await expect(editor).toContainText('done');
  });

  // Safari on iOS doesn't send pointerup for a tap next to the cursor
  test('should pick a note with a tap next to the cursor', async ({ page }) => {
    const editor = getEditor(page);

    await page.keyboard.type('[[11');
    const option = popover(page).getByText('112', { exact: true });
    await option.dispatchEvent('pointerdown', { pointerType: 'touch' });
    // The editor loses the focus unless this is prevented
    const isMouseDownPrevented = await option.evaluate(
      (element) =>
        !element.dispatchEvent(
          new MouseEvent('mousedown', { bubbles: true, cancelable: true })
        )
    );
    expect(isMouseDownPrevented).toBe(true);
    await option.dispatchEvent('mouseup');
    await option.dispatchEvent('click');

    await expect(editor.getByTestId('note-link-element')).toHaveText('112');
  });

  test('should fit suggestions on a short screen', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 400 });
    await page.keyboard.type('[[1');
    const options = popover(page).locator('.cursor-pointer');

    await expect(options.first()).toBeInViewport({ ratio: 0.9 });
    await expect(options.last()).not.toBeInViewport();

    // Goes from the first option to the last one
    await page.keyboard.press('ArrowUp');
    await expect(options.last()).toBeInViewport({ ratio: 0.9 });
    await page.keyboard.press('ArrowDown');
    await expect(options.first()).toBeInViewport({ ratio: 0.9 });
  });

  test('should fit the link popover on a short screen', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 400 });
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.type('This is a test');
    await setSelection(getEditor(page), 'This is');
    await expect(popover(page).getByLabel('Bold')).toBeVisible();
    await page.keyboard.press('ControlOrMeta+k');
    const input = popover(page).getByRole('textbox');
    const options = popover(page).locator('.cursor-pointer');

    await input.fill('1');
    await expect(input).toBeInViewport({ ratio: 1 });
    await expect(options.first()).toBeInViewport({ ratio: 0.9 });
    await expect(options.last()).not.toBeInViewport();

    await page.keyboard.press('ArrowUp');
    await expect(options.last()).toBeInViewport({ ratio: 0.9 });
    await expect(input).toBeInViewport({ ratio: 1 });
  });

  test('should link the selected text to a web page', async ({ page }) => {
    const editor = getEditor(page);
    const input = popover(page).getByRole('textbox');

    await page.keyboard.type('This is a test');
    await setSelection(editor, 'This is');
    await expect(popover(page).getByLabel('Bold')).toBeVisible();
    await page.keyboard.press('ControlOrMeta+k');
    await expect(input).toBeFocused();

    // Closing it puts the selection back
    await page.keyboard.press('Escape');
    await expect(input).toHaveCount(0);
    await expect(editor).toBeFocused();
    await expect
      .poll(() => page.evaluate(() => window.getSelection()?.toString()))
      .toBe('This is');

    await page.keyboard.press('ControlOrMeta+k');
    await input.fill('https://example.com');
    await page.keyboard.press('Enter');
    await expect(popover(page).getByRole('textbox')).toHaveCount(0);
    await expect(editor.locator('a')).toHaveAttribute(
      'href',
      'https://example.com'
    );
    await expect(editor.locator('a')).toContainText('This is');
  });

  test('should go back to the editor when tabbing out', async ({ page }) => {
    const editor = getEditor(page);

    await page.keyboard.type('This is a test');
    await setSelection(editor, 'This is');
    await expect(popover(page).getByLabel('Bold')).toBeVisible();
    await page.keyboard.press('ControlOrMeta+k');
    await expect(popover(page).getByRole('textbox')).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(popover(page).getByRole('textbox')).toHaveCount(0);
    await expect(editor).toBeFocused();
    await expect(editor).toContainText('This is a test');
  });

  test('should keep the toolbar in place as the selection grows on mobile', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 412, height: 800 });
    await page.keyboard.type(
      'One line\nAnother line\nA line that is much longer'
    );
    await moveCursorToStart(getEditor(page));
    await page.keyboard.press('ArrowRight');

    await page.keyboard.press('Shift+ArrowDown');
    await expect(popover(page)).toBeVisible();
    const before = await popover(page).boundingBox();
    await page.keyboard.press('Shift+ArrowDown');
    await page.keyboard.press('Shift+End');

    // It moves down with the selection, but not sideways
    await expect
      .poll(async () => (await popover(page).boundingBox())?.y)
      .toBeGreaterThan(before?.y ?? 0);
    expect((await popover(page).boundingBox())?.x).toBe(before?.x);
  });

  test('should keep the toolbar next to the selection while scrolling', async ({
    page,
  }) => {
    const editor = getEditor(page);
    await page.setViewportSize({ width: 1280, height: 400 });
    for (let line = 0; line < 12; line++) {
      await page.keyboard.press('Enter');
    }
    await page.keyboard.type('Select me');
    await setSelection(editor, 'Select me');

    const gap = async () => {
      const text = await editor.getByText('Select me').boundingBox();
      const toolbar = await popover(page).boundingBox();
      return text && toolbar
        ? Math.round(text.y - (toolbar.y + toolbar.height))
        : null;
    };
    await expect.poll(gap).toBeGreaterThan(0);
    const before = await gap();

    await editor.hover();
    await page.mouse.wheel(0, 40);
    await expect.poll(gap).toBe(before);
  });
});
