import { test } from '@playwright/test';
import {
  getEditor,
  getNoteLinkElement,
  getSidebarNoteLink,
  setup,
  targetPage,
} from './support/helpers';

test.describe('pages', () => {
  test.beforeEach(async ({ page }) => {
    await setup(page);
  });

  test('should be able to target elements on different pages', async ({
    page,
  }) => {
    // open note '001=>421'
    await getSidebarNoteLink(page, '001=>421').click();

    // click on the link to note '421'
    // first() is specified because there are multiple links to note 421
    await getNoteLinkElement(page, '421').first().click();

    // type into the editor of page '001=>421'
    await getEditor(targetPage(page, '001=>421')).pressSequentially('l');

    // type into the editor of page '421'
    await getEditor(targetPage(page, '421')).pressSequentially('r');
  });
});
