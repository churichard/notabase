import { expect, test, type Page } from '@playwright/test';
import {
  getEditor,
  moveCursorToStart,
  setSelection,
  setup,
  visitNote,
} from '../support/helpers';

const NOTE_ID = '2c1f8ccd-42ad-4f94-ab7d-c36abb1328ca';

async function typeAndSelectText(page: Page) {
  await visitNote(page, NOTE_ID);
  const editor = getEditor(page);

  await moveCursorToStart(editor);
  await page.keyboard.type('This is a test');

  await setSelection(editor, 'This is');
  return editor;
}

test.describe('hovering toolbar', () => {
  test.beforeEach(async ({ page }) => {
    await setup(page);
  });

  test('toolbar appears when text is selected and disappears when text is deselected', async ({
    page,
  }) => {
    const editor = await typeAndSelectText(page);

    await expect(page.getByTestId('editor-popover')).toBeVisible();
    await expect(page.getByLabel('Bold', { exact: true })).toBeVisible();

    await setSelection(editor, '');

    await expect(page.getByTestId('editor-popover')).toHaveCount(0);
    await expect(page.getByLabel('Bold', { exact: true })).toHaveCount(0);
  });

  // Safari on iOS doesn't send pointerup when a selection handle is dragged, or
  // when something next to a handle is tapped
  test('toolbar stays after a selection handle is dragged', async ({
    page,
  }) => {
    const editor = await typeAndSelectText(page);
    const bold = page.getByLabel('Bold', { exact: true });
    await expect(bold).toBeVisible();

    await editor.dispatchEvent('pointerdown', { pointerType: 'touch' });
    await setSelection(editor, 'This is a');

    await expect(bold).toBeVisible();
  });

  test('can format text with a tap next to a selection handle', async ({
    page,
  }) => {
    const editor = await typeAndSelectText(page);
    const bold = page.getByLabel('Bold', { exact: true });

    await bold.dispatchEvent('pointerdown', { pointerType: 'touch' });
    // The editor loses the focus and the selection unless this is prevented
    const isMouseDownPrevented = await bold.evaluate(
      (button) =>
        !button.dispatchEvent(
          new MouseEvent('mousedown', { bubbles: true, cancelable: true })
        )
    );
    expect(isMouseDownPrevented).toBe(true);
    await bold.dispatchEvent('mouseup');
    await bold.dispatchEvent('click');

    await expect(editor.locator('strong')).toHaveText('This is');
  });

  const formats = [
    { name: 'bold', label: 'Bold', tag: 'strong' },
    { name: 'italics', label: 'Italic', tag: 'em' },
    { name: 'underlined', label: 'Underline', tag: 'u' },
    { name: 'strikethrough', label: 'Strikethrough', tag: 's' },
    { name: 'code', label: 'Code', tag: 'code' },
    { name: 'highlighted', label: 'Highlight', tag: 'mark' },
  ];

  for (const { name, label, tag } of formats) {
    test(`can make text ${name}`, async ({ page }) => {
      const editor = await typeAndSelectText(page);

      await page.getByLabel(label, { exact: true }).click();

      await expect(editor.locator(tag).first()).toHaveText('This is');
    });
  }
});
