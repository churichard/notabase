import { execFileSync } from 'child_process';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';
import { ElementType } from 'types/slate';
import user from './fixtures/user.json';
import {
  createSupabaseClient,
  getEditor,
  loadSession,
  moveCursorToEnd,
  seedDatabase,
  signIn,
  visitNote,
} from './support/helpers';

const DAY_MS = 24 * 60 * 60 * 1000;
const PUBLIC_NOTE_ID = '5a3c1a0e-7f0b-4c55-9f0c-0d6f3d1f0a01';
const PRIVATE_NOTE_ID = '5a3c1a0e-7f0b-4c55-9f0c-0d6f3d1f0a02';
const PERMISSION_ERROR = "Oops! Either this page doesn't exist";
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

const createAdminClient = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
    process.env.SUPABASE_SERVICE_KEY ?? '',
    { auth: { persistSession: false } }
  );

const suspendSite = (...args: string[]) =>
  execFileSync('node', ['scripts/suspend-site.js', ...args], {
    encoding: 'utf8',
  });

const paragraph = (text: string) => [
  { id: PUBLIC_NOTE_ID, type: 'paragraph', children: [{ text }] },
];

test.describe('published pages', () => {
  let admin: SupabaseClient;
  let owner: SupabaseClient;
  let ownerId: string;
  let siteId: string;
  let session: Record<string, string>;
  let pagePath: string;

  const updateSite = async (values: Record<string, unknown>) => {
    const { error } = await admin.from('sites').update(values).eq('id', siteId);
    expect(error).toBeNull();
  };

  test.beforeEach(async () => {
    seedDatabase();
    admin = createAdminClient();
    const auth = await signIn(user.email, user.password);
    owner = auth.supabase;
    ownerId = auth.user.id;
    session = auth.storage;

    // The database trigger creates the site
    const { error: subscriptionError } = await admin
      .from('subscriptions')
      .insert({
        user_id: ownerId,
        stripe_customer_id: 'cus_test',
        plan_id: 'pro',
        subscription_status: 'active',
        current_period_end: new Date(Date.now() + 30 * DAY_MS).toISOString(),
      });
    expect(subscriptionError).toBeNull();
    const { data: site } = await admin
      .from('sites')
      .select('id')
      .eq('user_id', ownerId)
      .single();
    siteId = site?.id;
    pagePath = `/publish/${siteId}/note/${PUBLIC_NOTE_ID}/`;

    const { error: notesError } = await owner.from('notes').insert([
      {
        id: PUBLIC_NOTE_ID,
        user_id: ownerId,
        title: 'Public note',
        visibility: 'public',
        content: paragraph('Anyone can read this'),
      },
      {
        id: PRIVATE_NOTE_ID,
        user_id: ownerId,
        title: 'Private note',
        visibility: 'private',
        content: paragraph('Only I can read this'),
      },
    ]);
    expect(notesError).toBeNull();
  });

  test('shows a public note with a report link', async ({ page }) => {
    await page.goto(pagePath);
    await expect(page.getByText('Anyone can read this')).toBeVisible();

    const href = await page
      .getByRole('link', { name: 'Report this page' })
      .getAttribute('href');
    expect(href).toMatch(/^mailto:/);
    expect(decodeURIComponent(href ?? '')).toContain(pagePath);
  });

  test('only opens safe links', async ({ page }) => {
    const link = (url: string, text: string) => ({
      id: PRIVATE_NOTE_ID,
      type: ElementType.ExternalLink,
      url,
      children: [{ text }],
    });
    const { error } = await owner
      .from('notes')
      .update({
        content: [
          {
            id: PUBLIC_NOTE_ID,
            type: ElementType.Paragraph,
            children: [
              { text: '' },
              link('https://example.com', 'Safe link'),
              { text: ' ' },
              link('javascript:document.title="ran"', 'Unsafe link'),
              { text: '' },
            ],
          },
        ],
      })
      .eq('id', PUBLIC_NOTE_ID);
    expect(error).toBeNull();

    await page.goto(pagePath);
    await expect(page.getByRole('link', { name: 'Safe link' })).toHaveAttribute(
      'href',
      'https://example.com'
    );
    await expect(
      page.locator('a').filter({ hasText: 'Unsafe link' })
    ).not.toHaveAttribute('href');
  });

  test('keeps the text and formatting of copied notes', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const element = (
      type: ElementType,
      children: unknown[],
      props: Record<string, unknown> = {}
    ) => ({ id: PUBLIC_NOTE_ID, type, children, ...props });
    const { error } = await owner
      .from('notes')
      .update({
        content: [
          element(ElementType.Paragraph, [
            { text: 'See ' },
            element(ElementType.NoteLink, [{ text: 'Garden' }], {
              noteId: PRIVATE_NOTE_ID,
              noteTitle: 'Garden',
            }),
            { text: ' and ' },
            element(ElementType.Tag, [{ text: '#seeds' }], { name: 'seeds' }),
            { text: ' ' },
            { text: 'today', bold: true },
          ]),
          element(ElementType.CodeBlock, [{ text: 'a\n  b' }]),
          element(ElementType.Paragraph, [{ text: 'Last' }]),
        ],
      })
      .eq('id', PUBLIC_NOTE_ID);
    expect(error).toBeNull();

    await page.goto(pagePath);
    await page
      .locator('[contenteditable="false"]', {
        has: page.getByTestId('paragraph'),
      })
      .selectText();
    await page.keyboard.press('ControlOrMeta+c');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied.split(/\n+/).filter(Boolean)).toEqual([
      'See Garden and #seeds today',
      'a',
      '  b',
      'Last',
    ]);

    await loadSession(page, session);
    await visitNote(page, PRIVATE_NOTE_ID);
    const editor = getEditor(page);
    await moveCursorToEnd(editor);
    await page.keyboard.press('Enter');
    await page.keyboard.press('ControlOrMeta+v');
    await expect(editor.locator('strong')).toHaveText('today');
    await expect(editor.locator('pre')).toHaveText('a\n  b');
    await expect(editor.getByTestId('paragraph').last()).toHaveText('Last');
  });

  test('does not show a private note', async ({ page }) => {
    await page.goto(`/publish/${siteId}/note/${PRIVATE_NOTE_ID}/`);
    await expect(page.getByText(PERMISSION_ERROR)).toBeVisible();
    await expect(page.getByText('Only I can read this')).toHaveCount(0);
  });

  test('shows an error for a site that does not exist', async ({ page }) => {
    for (const id of [PRIVATE_NOTE_ID, 'not-a-uuid']) {
      await page.goto(`/publish/${id}/note/${PUBLIC_NOTE_ID}/`);
      await expect(page.getByText(PERMISSION_ERROR)).toBeVisible();
    }
  });

  test('hides new sites from search engines', async ({ page }) => {
    const robots = page.locator('meta[name="robots"][content="noindex"]');

    await page.goto(pagePath);
    await expect(page.getByText('Anyone can read this')).toBeVisible();
    await expect(robots).toHaveCount(1);

    await updateSite({
      created_at: new Date(Date.now() - 31 * DAY_MS).toISOString(),
    });
    await page.reload();
    await expect(page.getByText('Anyone can read this')).toBeVisible();
    await expect(robots).toHaveCount(0);
  });

  test('public notes can only be read while the site is live', async () => {
    const visitor = createSupabaseClient();
    const readNoteIds = async () => {
      const { data } = await visitor.rpc('get_published_notes', {
        site_id: siteId,
      });
      return data?.map((note: { id: string }) => note.id);
    };

    expect(await readNoteIds()).toEqual([PUBLIC_NOTE_ID]);

    await updateSite({ is_active: false });
    expect(await readNoteIds()).toEqual([]);

    await updateSite({
      is_active: true,
      suspended_at: new Date().toISOString(),
    });
    expect(await readNoteIds()).toEqual([]);

    // The owner can still read their notes, but can't lift the suspension
    const { data: ownNotes } = await owner
      .from('notes')
      .select('id')
      .eq('id', PUBLIC_NOTE_ID);
    expect(ownNotes).toHaveLength(1);
    const { error } = await owner
      .from('sites')
      .update({ suspended_at: null })
      .eq('id', siteId);
    expect(error).not.toBeNull();

    // A subscription change turns is_active back on, but not the site
    await admin
      .from('subscriptions')
      .update({ cancel_at_period_end: true })
      .eq('user_id', ownerId);
    expect(await readNoteIds()).toEqual([]);
  });

  test('published notes and sites cannot be listed', async () => {
    const visitor = createSupabaseClient();
    for (const table of ['notes', 'sites']) {
      const { data, error } = await visitor.from(table).select('id');
      expect(error).toBeNull();
      expect(data).toEqual([]);
    }

    // The publish menu reads the owner's own site
    const { data: ownSites } = await owner.from('sites').select('id');
    expect(ownSites).toEqual([{ id: siteId }]);
  });

  test('suspending a site hides its page and images', async ({ page }) => {
    const path = `${ownerId}/image.png`;
    const bucket = owner.storage.from('user-assets');
    const { error: uploadError } = await bucket.upload(path, PNG, {
      contentType: 'image/png',
    });
    expect(uploadError).toBeNull();
    const { data } = await bucket.createSignedUrl(path, 3600);
    const getImageStatus = async () =>
      (await fetch(data?.signedUrl ?? '', { cache: 'no-store' })).ok;
    expect(await getImageStatus()).toBe(true);

    suspendSite(`http://localhost:3000${pagePath}`);
    await page.goto(pagePath);
    await expect(page.getByText(PERMISSION_ERROR)).toBeVisible();
    expect(await getImageStatus()).toBe(false);
    const { error: suspendedUploadError } = await bucket.upload(
      `${ownerId}/another.png`,
      PNG,
      { contentType: 'image/png' }
    );
    expect(suspendedUploadError).not.toBeNull();

    suspendSite(siteId, '--restore');
    await page.reload();
    await expect(page.getByText('Anyone can read this')).toBeVisible();
    expect(await getImageStatus()).toBe(true);
  });

  test('tells the owner that their site is suspended', async ({ page }) => {
    await updateSite({ suspended_at: new Date().toISOString() });
    await loadSession(page, session);
    await visitNote(page, PUBLIC_NOTE_ID);
    await page.getByTestId('publish-menu-button').click();
    await expect(page.getByTestId('publish-menu')).toContainText(
      'We suspended your published site'
    );
  });

  test('only stores images', async () => {
    const bucket = owner.storage.from('user-assets');
    for (const contentType of ['text/html', 'image/svg+xml']) {
      const { error } = await bucket.upload(`${ownerId}/file.png`, PNG, {
        contentType,
      });
      expect(error?.message).toContain('mime type');
    }
  });
});
