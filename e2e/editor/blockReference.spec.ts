import { expect, test } from '@playwright/test';
import {
  END_OF_LINE_KEY,
  getEditor,
  moveCursorToEnd,
  moveCursorToStart,
  paste,
  pressCursorKey,
  setup,
  visitNote,
} from '../support/helpers';

const BLANK_NOTE_ID = '2c1f8ccd-42ad-4f94-ab7d-c36abb1328ca';
const NOTE_WITH_BLOCK_REF_ID = 'c5e7a286-5ee7-40fa-bd36-5df278ba9575';

test.describe('block reference', () => {
  test.beforeEach(async ({ page }) => {
    await setup(page);
  });

  test('can add a block reference by copying and pasting the block ref', async ({
    page,
  }) => {
    await visitNote(page, BLANK_NOTE_ID);
    const editor = getEditor(page);

    // Type some text into the editor, then click the 3 dots to the left
    await moveCursorToStart(editor);
    await page.keyboard.type('This is a test');
    await page.getByTestId('dropdown-button').first().click();

    // Copy the block reference
    await page.getByText('Copy block reference', { exact: true }).click();

    // Create a new block, then paste the block reference in it
    const text = await page.evaluate(() => navigator.clipboard.readText());
    await moveCursorToEnd(editor);
    await page.keyboard.press('Enter');
    await paste(editor, text);

    // Assert that there are now two blocks with the same content
    await expect(page.getByText('This is a test', { exact: true })).toHaveCount(
      2
    );

    // Assert that there is no error with the block reference
    await expect(page.getByText('Error: no block with id')).toHaveCount(0);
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
