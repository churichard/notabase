import { expect, test, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import user_new from './fixtures/user_new.json';
import {
  getEditor,
  getLinkedReference,
  getNoteLinkElement,
  getNoteTitle,
  getSidebarNoteLink,
  loadSession,
  seedDatabase,
  signIn,
  targetPage,
} from './support/helpers';

const STARTER_TITLES = ['Getting Started', 'Linked Note', 'Page Stacking'];

const createAdminClient = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
    process.env.SUPABASE_SERVICE_KEY ?? '',
    { auth: { autoRefreshToken: false, persistSession: false } }
  );

/** Creates a confirmed user and returns a signed-in session for them. */
async function createUser() {
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.createUser({
    ...user_new,
    email_confirm: true,
  });
  expect(error).toBeNull();
  return { admin, ...(await signIn(user_new.email, user_new.password)) };
}

/**
 * Creates a user the way they'll be once the database trigger is gone: with no
 * notes, and not yet onboarded.
 */
async function createUserWithoutNotes() {
  const session = await createUser();
  const { admin, user } = session;
  const { error: notesError } = await admin
    .from('notes')
    .delete()
    .eq('user_id', user.id);
  expect(notesError).toBeNull();
  const { error: userError } = await admin
    .from('users')
    .update({ onboarded_at: null })
    .eq('id', user.id);
  expect(userError).toBeNull();
  return session;
}

type Session = Awaited<ReturnType<typeof createUser>>;

const getTitles = async ({ admin, user }: Session) => {
  const { data } = await admin
    .from('notes')
    .select('title')
    .eq('user_id', user.id)
    .order('title');
  return data?.map((note) => note.title);
};

const getOnboardedAt = async ({ admin, user }: Session) => {
  const { data } = await admin
    .from('users')
    .select('onboarded_at')
    .eq('id', user.id)
    .single();
  return data?.onboarded_at;
};

const requestOnboarding = async (page: Page, { supabase }: Session) => {
  const { data } = await supabase.auth.getSession();
  return page.request.post('/api/onboarding/', {
    headers: { Authorization: `Bearer ${data.session?.access_token}` },
  });
};

test.describe('onboarding', () => {
  test.beforeEach(() => {
    seedDatabase();
  });

  test('gives a new user starter notes that link to each other', async ({
    page,
  }) => {
    const session = await createUserWithoutNotes();
    await loadSession(page, session.storage);

    await page.goto('/app');

    await expect(page).toHaveURL(/\/app\/note\//);
    await expect(getNoteTitle(page, 'Getting Started')).toBeVisible();
    await expect(getEditor(page)).toContainText('Welcome to Notabase!');
    for (const title of STARTER_TITLES) {
      await expect(getSidebarNoteLink(page, title)).toBeVisible();
    }

    await getNoteLinkElement(page, 'Linked Note').click();
    const linkedNote = targetPage(page, 'Linked Note');
    await expect(getEditor(linkedNote)).toContainText(
      'Clicking on a linked note'
    );
    await expect(
      getLinkedReference(linkedNote, 'Getting Started')
    ).toBeVisible();

    await getNoteLinkElement(linkedNote, 'stack').click();
    await expect(getEditor(targetPage(page, 'Page Stacking'))).toContainText(
      'read/edit multiple notes at once'
    );

    expect(await getTitles(session)).toEqual(STARTER_TITLES);
    expect(await getOnboardedAt(session)).not.toBeNull();
  });

  test('gives a user who has just signed up one set of notes', async ({
    page,
  }) => {
    const session = await createUser();
    await loadSession(page, session.storage);

    await page.goto('/app');

    await expect(getNoteTitle(page, 'Getting Started')).toBeVisible();
    expect(await getTitles(session)).toEqual(STARTER_TITLES);
    expect(await getOnboardedAt(session)).not.toBeNull();
  });

  test('leaves the app empty for a user who deleted every note', async ({
    page,
  }) => {
    const session = await createUserWithoutNotes();
    await loadSession(page, session.storage);
    await page.goto('/app');
    await expect(getNoteTitle(page, 'Getting Started')).toBeVisible();

    const { error } = await session.supabase
      .from('notes')
      .delete()
      .eq('user_id', session.user.id);
    expect(error).toBeNull();
    await page.goto('/app');

    await expect(page.getByText('Get started by clicking')).toBeVisible();
    await expect(page.getByTestId('sidebar-note-link')).toHaveCount(0);
    expect((await requestOnboarding(page, session)).status()).toBe(204);
    expect(await getTitles(session)).toEqual([]);
  });

  test('creates one set of notes when requests overlap', async ({ page }) => {
    const session = await createUserWithoutNotes();

    const responses = await Promise.all(
      Array.from({ length: 5 }, () => requestOnboarding(page, session))
    );

    expect(responses.map((res) => res.status())).toEqual(
      Array.from({ length: 5 }, () => 204)
    );
    expect(await getTitles(session)).toEqual(STARTER_TITLES);
  });

  test('does not add starter notes for a user who already has notes', async ({
    page,
  }) => {
    const session = await createUserWithoutNotes();
    const { error } = await session.supabase
      .from('notes')
      .insert({ user_id: session.user.id, title: 'My note' });
    expect(error).toBeNull();

    expect((await requestOnboarding(page, session)).status()).toBe(204);

    expect(await getTitles(session)).toEqual(['My note']);
    expect(await getOnboardedAt(session)).not.toBeNull();
  });
});
