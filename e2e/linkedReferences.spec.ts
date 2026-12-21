// These tests use the notes from the the 'notes.json fixture
// The note titles can be read as:
// {# of references}{# of notes referrencing it}{id}
// Example: Note '001' has 0 references from 0 notes
// and is the first of its kind
// Example: Note '002' has 0 references from 0 notes
// and it is the second of its kind
// Example: Note '421' has 4 references from 2 notes
// and is the first of its kind

// Links to other notes are indicated by '=>'
// Example: Note '001=>111' means this note has a
// note link element for note '111'. The result is
// note '111 'has a linked reference from '001=>111'

import { expect, test } from '@playwright/test';
import {
  getEditor,
  getLinkedReference,
  getLinkedReferences,
  getNoteLinkElement,
  getNoteTitle,
  getNotesWithLinkedReferences,
  getSidebarNoteLink,
  moveCursorToEnd,
  setup,
  targetPage,
} from './support/helpers';

test.describe('linked references', () => {
  test.beforeEach(async ({ page }) => {
    await setup(page);
  });

  test('should open an existing note after clicking on a note link element', async ({
    page,
  }) => {
    // open note '001=>111'
    await getSidebarNoteLink(page, '001=>111').click();

    // click on the link to note '111' in page '001=>111'
    await getNoteLinkElement(targetPage(page, '001=>111'), '111').click();

    // checks if note '111' displayed
    await expect(targetPage(page, '111')).toBeVisible();
  });

  test('should show linked references from referring links', async ({
    page,
  }) => {
    // open note '111'
    await getSidebarNoteLink(page, '111').click();

    const note = targetPage(page, '111');
    // check note '111' has 1 linked reference
    await expect(getLinkedReferences(note)).toHaveCount(1);
    // check the linked reference is from '001=>111'
    await expect(getLinkedReference(note, '001=>111')).toBeVisible();
  });

  test('should change the note link element text when the source note title is changed', async ({
    page,
  }) => {
    // open note '001=>112'
    await getSidebarNoteLink(page, '001=>112').click();

    // click on the link to note '112'
    await getNoteLinkElement(targetPage(page, '001=>112'), '112').click();

    // change the title of note '112' from '112' to '112x'
    await moveCursorToEnd(getNoteTitle(targetPage(page, '112'), '112'));
    await page.keyboard.type('x');

    // the link in note '001=>112' should have changed from '112' to '112x'
    await expect(
      getNoteLinkElement(targetPage(page, '001=>112'), '112x')
    ).toBeVisible();
  });

  test('should display link references in both notes that are bidirectionally linked', async ({
    page,
  }) => {
    // open note '111=>112'
    await getSidebarNoteLink(page, '111=>112').click();

    const first = targetPage(page, '111=>112');
    // check note '111=>112' has 1 linked reference
    await expect(getLinkedReferences(first)).toHaveCount(1);
    // check note '111=>112' is referenced by '112=>111'
    await expect(getLinkedReference(first, '112=>111')).toBeVisible();
    // click on the link to '112=>111'
    await getNoteLinkElement(first, '112=>111').first().click();

    const second = targetPage(page, '112=>111');
    // check note '112=>111' has 1 linked reference
    await expect(getLinkedReferences(second)).toHaveCount(1);
    // check note '112=>111' is referenced by '111=>112'
    await expect(getLinkedReference(second, '111=>112')).toBeVisible();
    // check link to note '111=>112' exists
    await expect(getNoteLinkElement(second, '111=>112').first()).toBeVisible();
  });

  test('should display multiple references from the same file in the same backlink note branch', async ({
    page,
  }) => {
    // open note '001=>211'
    await getSidebarNoteLink(page, '001=>211').click();

    const source = targetPage(page, '001=>211');
    // create a new note link element referencing note 211
    await moveCursorToEnd(getEditor(source));
    await page.keyboard.type('[[211]]');
    // click on the link to note '211'
    // first() is specified because there are multiple links to note 211
    await getNoteLinkElement(source, '211').first().click();

    const target = targetPage(page, '211');
    // check there is only 1 note referencing this note
    await expect(getNotesWithLinkedReferences(target)).toHaveCount(1);
    // check note '211' is referenced by '001=>211'
    await expect(getLinkedReference(target, '001=>211')).toBeVisible();
    // check there are 3 linked references to that note
    await expect(getLinkedReferences(target)).toHaveCount(3);
  });

  test('should display references from different pages in their own backlink note branch', async ({
    page,
  }) => {
    // open note '221'
    await getSidebarNoteLink(page, '221').click();

    const note = targetPage(page, '221');
    // note should be referenced by two notes
    await expect(getNotesWithLinkedReferences(note)).toHaveCount(2);
    // there should be 1 reference from note '001=>221'
    await expect(getLinkedReference(note, '001=>221')).toHaveCount(1);
    // there should be 1 reference from note '002=>221'
    await expect(getLinkedReference(note, '002=>221')).toHaveCount(1);
  });

  test('should display the correct number of total linked references', async ({
    page,
  }) => {
    // open note '421'
    await getSidebarNoteLink(page, '421').click();

    const note = targetPage(page, '421');
    // it should display "4 Linked References"
    await expect(
      note.locator('p').filter({ hasText: /^\d+ Linked References$/ })
    ).toContainText('4');

    // there should be 4 link references to note '421'
    await expect(getLinkedReferences(note)).toHaveCount(4);
  });

  test('should open note when you click on backlink note branch', async ({
    page,
  }) => {
    // open note '111'
    await getSidebarNoteLink(page, '111').click();

    // click on note '001=>111' in the linked reference section
    await getLinkedReference(targetPage(page, '111'), '001=>111').click();

    // check if note '001=>111' is displayed
    await expect(targetPage(page, '001=>111')).toBeVisible();
  });

  test('should remove note link elements when notes are deleted', async ({
    page,
  }) => {
    // open note '111'
    await getSidebarNoteLink(page, '111').click();

    // wait for the next request that deletes a note
    const deleted = page.waitForResponse(
      (response) =>
        response.request().method() === 'DELETE' &&
        response.url().includes('/rest/v1/notes?id=')
    );

    // click on the [...] button on the note page
    await page.getByTestId('note-menu-button').click();
    // click on the delete dropdown-menu-item
    await page
      .getByTestId('note-menu-button-dropdown')
      .locator('button')
      .filter({ hasText: 'Delete' })
      .click();

    // wait for the note to be deleted
    expect((await deleted).status()).toBe(204);

    // open note '001=>111'
    await getSidebarNoteLink(page, '001=>111').click();

    const note = targetPage(page, '001=>111');
    // check that the text '111' exists
    await expect(getEditor(note)).toContainText('111');
    // but the '111' text is no longer a note link element
    await expect(note.getByTestId('note-link-element')).toHaveCount(0);
  });

  test('should remove linked reference when the reference is deleted', async ({
    page,
  }) => {
    // open note '001=>111'
    await getSidebarNoteLink(page, '001=>111').click();

    const source = targetPage(page, '001=>111');
    // delete the note link element for '111' using the keyboard
    await moveCursorToEnd(getEditor(source));
    await page.keyboard.press('Backspace');
    // check '111' note link element was deleted
    await expect(source.getByTestId('note-link-element')).toHaveCount(0);

    // open note '111'
    await getSidebarNoteLink(page, '111').click();

    const target = targetPage(page, '111');
    await expect(target).toBeVisible();
    // note '001=>111' should no longer reference this note
    await expect(getLinkedReferences(target)).toHaveCount(0);
  });
});
