import fs from 'fs';
import { expect, test, type Page } from '@playwright/test';
import JSZip from 'jszip';
import notes from './fixtures/notes.json';
import user from './fixtures/user.json';
import {
  getEditor,
  getNoteLinkElement,
  getSidebarNoteLink,
  getToastByContent,
  setup,
  signIn,
  visitNote,
} from './support/helpers';

const NOTE_ID = notes.find((note) => note.title === '001=>111')?.id ?? '';

const clickOption = async (page: Page, name: string) => {
  await page.getByTestId('note-menu-button').click();
  await page.getByRole('menuitem', { name, exact: true }).click();
};

test.describe('import and export', () => {
  test.beforeEach(async ({ page }) => {
    await setup(page);
  });

  test('should import a Markdown file', async ({ page }) => {
    // Leave room under the Basic plan's note limit
    const { supabase } = await signIn(user.email, user.password);
    await supabase.from('notes').delete().neq('id', NOTE_ID);
    await visitNote(page, NOTE_ID);

    const fileChooserPromise = page.waitForEvent('filechooser');
    await clickOption(page, 'Import');
    await (
      await fileChooserPromise
    ).setFiles({
      name: 'Imported.md',
      mimeType: 'text/markdown',
      buffer: Buffer.from('# Heading\n\nSee [[Linked note]] and **bold**.'),
    });

    await expect(
      getToastByContent(page, '2 notes were successfully imported.')
    ).toBeVisible();
    await page.reload();
    await getSidebarNoteLink(page, 'Imported').click();
    await expect(getEditor(page).last()).toContainText('Heading');
    await expect(getNoteLinkElement(page, 'Linked note')).toBeVisible();
  });

  test('should export one note as Markdown', async ({ page }) => {
    await visitNote(page, NOTE_ID);

    const downloadPromise = page.waitForEvent('download');
    await clickOption(page, 'Export');
    const download = await downloadPromise;

    expect(fs.readFileSync(await download.path(), 'utf8')).toContain('[[111]]');
  });

  test('should export every note as a zip file', async ({ page }) => {
    await visitNote(page, NOTE_ID);

    const downloadPromise = page.waitForEvent('download');
    await clickOption(page, 'Export All');
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe('notabase-export.zip');
    const zip = await JSZip.loadAsync(fs.readFileSync(await download.path()));
    expect(Object.keys(zip.files)).toEqual(
      expect.arrayContaining(notes.map((note) => `${note.title}.md`))
    );
  });
});
