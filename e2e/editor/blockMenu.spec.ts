import { expect, test } from '@playwright/test';
import {
  getEditor,
  moveCursorToStart,
  setup,
  visitNote,
} from '../support/helpers';

const NOTE_ID = '2c1f8ccd-42ad-4f94-ab7d-c36abb1328ca';

test.describe('block menu', () => {
  test.beforeEach(async ({ page }) => {
    await setup(page);
  });

  test('can add a block below', async ({ page }) => {
    await visitNote(page, NOTE_ID);

    // Type some text into the editor, then click the 3 dots to the left
    await moveCursorToStart(getEditor(page));
    await page.keyboard.type('This is a test');
    await page.getByTestId('dropdown-button').first().click();

    // Assert that there is one paragraph
    await expect(page.getByTestId('paragraph')).toHaveCount(1);

    // Add block below
    await page.getByText('Add block below', { exact: true }).click();

    // Assert that there are now two paragraphs
    await expect(page.getByTestId('paragraph')).toHaveCount(2);
  });
});
