import { expect, test, type Locator, type Page } from '@playwright/test';
import notes from './fixtures/notes.json';
import user from './fixtures/user.json';
import {
  getEditor,
  getSidebarNoteLink,
  getToastByContent,
  setup,
  signIn,
  visitNote,
} from './support/helpers';

const getNoteId = (title: string) =>
  notes.find((note) => note.title === title)?.id ?? '';

const openSidebarButton = (page: Page) => page.getByLabel('Open sidebar');

/** Drags one sidebar note onto another with the mouse. */
async function dragOnto(page: Page, source: Locator, target: Locator) {
  await source.hover();
  await page.mouse.down();
  const box = await target.boundingBox();
  if (!box) {
    throw new Error('The drop target is not visible');
  }
  await page.mouse.move(box.x + 20, box.y + box.height / 2, { steps: 15 });
}

/** The ids of the notes nested directly under a note in the saved tree. */
async function getSavedChildIds(noteId: string) {
  const { supabase, user: authUser } = await signIn(user.email, user.password);
  const { data } = await supabase
    .from('users')
    .select('note_tree')
    .eq('id', authUser.id)
    .single();
  const tree: { id: string; children: { id: string }[] }[] =
    data?.note_tree ?? [];
  return tree
    .find((item) => item.id === noteId)
    ?.children.map((child) => child.id);
}

test.describe('sidebar', () => {
  test.beforeEach(async ({ page }) => {
    await setup(page);
  });

  test('should nest a note when it is dragged onto another note', async ({
    page,
  }) => {
    const source = getSidebarNoteLink(page, '112');
    const target = getSidebarNoteLink(page, '421');

    await dragOnto(page, source, target);
    await page.mouse.up();

    await expect
      .poll(() => getSavedChildIds(getNoteId('421')))
      .toEqual([getNoteId('112')]);

    // The target is collapsed, so its new child is hidden until it's expanded
    await expect(source).toHaveCount(0);
    await target.locator('..').getByRole('button').click();
    await expect(source).toBeVisible();
  });

  test('should leave the notes alone when a drag is canceled', async ({
    page,
  }) => {
    const source = getSidebarNoteLink(page, '112');

    await dragOnto(page, source, getSidebarNoteLink(page, '421'));
    await page.keyboard.press('Escape');
    await page.mouse.up();

    await expect(source).toHaveCount(1);
    await expect(source).toBeVisible();
    await expect(getToastByContent(page, 'unexpected error')).toHaveCount(0);
  });

  test('should open a note on click instead of dragging it', async ({
    page,
  }) => {
    await getSidebarNoteLink(page, '221').click();
    await expect(page).toHaveURL(new RegExp(getNoteId('221')));
  });

  test('should only render the visible notes of a long list', async ({
    page,
  }) => {
    const { supabase, user: authUser } = await signIn(
      user.email,
      user.password
    );
    const { error } = await supabase.from('notes').insert(
      Array.from({ length: 200 }, (_, i) => ({
        user_id: authUser.id,
        title: `zz ${String(i).padStart(3, '0')}`,
      }))
    );
    expect(error).toBeNull();
    await visitNote(page, getNoteId('221'));

    const links = page.getByTestId('sidebar-note-link');
    await expect(links.first()).toBeVisible();
    expect(await links.count()).toBeLessThan(100);

    await links.first().hover();
    await page.mouse.wheel(0, 100_000);
    await expect(getSidebarNoteLink(page, 'zz 199')).toBeVisible();
    await expect(getSidebarNoteLink(page, 'zz 000')).toHaveCount(0);
  });

  test('should close, stay closed after a reload, and open again', async ({
    page,
  }) => {
    await visitNote(page, getNoteId('221'));
    const link = getSidebarNoteLink(page, '221');
    await expect(link).toBeVisible();

    await page.keyboard.press('ControlOrMeta+Backslash');
    await expect(link).toHaveCount(0);

    await page.reload();
    await expect(openSidebarButton(page)).toBeVisible();
    await expect(getEditor(page)).toBeVisible();
    await expect(link).toHaveCount(0);

    await openSidebarButton(page).click();
    await expect(link).toBeVisible();
  });

  test('should close on mobile when the page behind it is tapped', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await visitNote(page, getNoteId('221'));
    const link = getSidebarNoteLink(page, '221');
    await expect(link).toHaveCount(0);

    await openSidebarButton(page).click();
    await expect(link).toBeInViewport({ ratio: 1 });

    await page.mouse.click(350, 400);
    await expect(link).toHaveCount(0);
  });
});
