import { expect, test } from '@playwright/test';
import {
  END_OF_LINE_KEY,
  getEditor,
  moveCursorToStart,
  pressCursorKey,
  setup,
  visitNote,
} from '../support/helpers';

const NOTE_WITH_BLOCK_REF_ID = 'c5e7a286-5ee7-40fa-bd36-5df278ba9575';

test.describe('block reference', () => {
  test.beforeEach(async ({ page }) => {
    await setup(page);
  });

  test('can edit a block and have its references update', async ({ page }) => {
    await visitNote(page, NOTE_WITH_BLOCK_REF_ID);
    const editor = getEditor(page);

    await moveCursorToStart(editor);
    await pressCursorKey(page, 'ArrowDown');
    await pressCursorKey(page, 'ArrowRight');
    await pressCursorKey(page, END_OF_LINE_KEY);
    await page.keyboard.type(' Hello');

    await expect(
      editor.getByText('This paragraph will be referenced. Hello', {
        exact: true,
      })
    ).toHaveCount(2);
  });

  test('can keep editing a referenced block after the note saves', async ({
    page,
  }) => {
    await visitNote(page, NOTE_WITH_BLOCK_REF_ID);
    const editor = getEditor(page);

    await editor
      .getByText('This paragraph will be referenced.', { exact: true })
      .first()
      .click();
    await pressCursorKey(page, END_OF_LINE_KEY);

    await page.keyboard.type(' Hello');

    // Wait for the block reference to show the edit. It catches up when the
    // note saves, and that render, followed by a cursor move that the browser
    // handles itself rather than Slate, used to crash the editor.
    await expect(
      editor.getByText('This paragraph will be referenced. Hello', {
        exact: true,
      })
    ).toHaveCount(2);

    await pressCursorKey(page, 'ArrowLeft');
    await pressCursorKey(page, END_OF_LINE_KEY);
    await page.keyboard.type(' World');

    await expect(
      editor.getByText('This paragraph will be referenced. Hello World', {
        exact: true,
      })
    ).toHaveCount(2);
    await expect(
      page.getByText('An unexpected error occurred when rendering this note.')
    ).toHaveCount(0);
  });
});
