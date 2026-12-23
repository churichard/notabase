import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import user from './fixtures/user.json';
import user_new from './fixtures/user_new.json';
import {
  createSupabaseClient,
  getEditor,
  getToastByContent,
  seedDatabase,
  signIn,
} from './support/helpers';

test.describe('User sign up, login, and logout', () => {
  test.beforeEach(() => {
    seedDatabase();
  });

  test('can login using UI', async ({ page }) => {
    await page.goto('/login');

    await page.locator('input[type="email"]').fill(user.email);
    await page.locator('input[type="password"]').fill(user.password);
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/\/app/);
  });

  test('loads the notes once after login', async ({ page }) => {
    const { user: authUser } = await signIn(user.email, user.password);
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
      process.env.SUPABASE_SERVICE_KEY ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    );
    const { error: noteError } = await admin
      .from('notes')
      .insert({ user_id: authUser.id, title: 'My note' });
    expect(noteError).toBeNull();
    // Onboarding loads the notes a second time
    const { error: userError } = await admin
      .from('users')
      .update({ onboarded_at: new Date().toISOString() })
      .eq('id', authUser.id);
    expect(userError).toBeNull();

    const noteListRequests: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (
        url.pathname === '/rest/v1/notes' &&
        url.searchParams.get('select')?.startsWith('id,')
      ) {
        noteListRequests.push(request.url());
      }
    });

    await page.goto('/login');
    await page.locator('input[type="email"]').fill(user.email);
    await page.locator('input[type="password"]').fill(user.password);
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/\/app\/note\//);
    await expect(getEditor(page)).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(noteListRequests).toHaveLength(1);
  });

  test('displays built-in browser login validation errors', async ({
    page,
  }) => {
    await page.goto('/login');

    // These validations are generated using the required HTML attribute on the form inputs

    // Check input types are correct and required attributes are present
    await expect(page.locator('input[type="email"]:required')).toBeAttached();
    await expect(
      page.locator('input[type="password"]:required')
    ).toBeAttached();

    // Submit form with empty username and password
    await page.locator('button[type="submit"]').click();

    // Check for empty field validation error
    await expect(page.locator('input:invalid').first()).toBeAttached();

    // Since the validation error was present the form inputs were correctly setup

    // The browser will also correctly show the other validation errors for those input types
  });

  test('displays toastify login validation error for incorrect password', async ({
    page,
  }) => {
    await page.goto('/login');

    await page.locator('input[type="email"]').fill(user.email);
    await page.locator('input[type="password"]').fill('x');

    await page.locator('button[type="submit"]').click();

    await expect(getToastByContent(page, 'Invalid')).toBeVisible();
  });

  test('displays toastify login validation error for incorrect username', async ({
    page,
  }) => {
    await page.goto('/login');

    await page.locator('input[type="email"]').fill('x@x.co');
    await page.locator('input[type="password"]').fill(user.password);

    await page.locator('button[type="submit"]').click();

    await expect(getToastByContent(page, 'Invalid')).toBeVisible();
  });

  test('can sign up using UI', async ({ page }) => {
    await page.goto('/signup');

    await page.locator('input[type="email"]').fill(user_new.email);
    await page.locator('input[type="password"]').fill(user_new.password);
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/\/confirm/);
    await expect(page.locator('input[type="email"]')).toHaveValue(
      user_new.email
    );
  });

  test('can confirm email with the code from the confirmation email', async ({
    page,
  }) => {
    // Create the unconfirmed user and get the code the email would contain
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
      process.env.SUPABASE_SERVICE_KEY ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    );
    const { data, error } = await admin.auth.admin.generateLink({
      type: 'signup',
      email: user_new.email,
      password: user_new.password,
    });
    expect(error).toBeNull();

    await page.goto('/confirm');
    await page.locator('input[type="email"]').fill(user_new.email);
    await page.locator('input#code').fill(data.properties?.email_otp ?? '');
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/\/app/);
  });

  test('displays an error for an incorrect confirmation code', async ({
    page,
  }) => {
    const { error } = await createSupabaseClient().auth.signUp({
      email: user_new.email,
      password: user_new.password,
    });
    expect(error).toBeNull();

    await page.goto('/confirm');
    await page.locator('input[type="email"]').fill(user_new.email);
    await page.locator('input#code').fill('000000');
    await page.locator('button[type="submit"]').click();

    await expect(
      getToastByContent(page, 'incorrect or has expired')
    ).toBeVisible();
    await expect(page).toHaveURL(/\/confirm/);
  });

  test('can sign up but cannot login until email is confirmed', async ({
    page,
  }) => {
    // sign up using the API
    await page.goto('/login');
    const { error } = await createSupabaseClient().auth.signUp({
      email: user_new.email,
      password: user_new.password,
    });
    expect(error).toBeNull();

    // login using UI
    await page.locator('input[type="email"]').fill(user_new.email);
    await page.locator('input[type="password"]').fill(user_new.password);
    await page.locator('button[type="submit"]').click();

    await expect(getToastByContent(page, 'Email not confirmed')).toBeVisible();
    await expect(page).toHaveURL(/\/confirm/);
  });

  test('displays error if you try to sign up twice within 1 minute', async ({
    page,
  }) => {
    await page.goto('/signup');

    // first sign up
    await page.locator('input[type="email"]').fill(user_new.email);
    await page.locator('input[type="password"]').fill(user_new.password);
    await page.locator('button[type="submit"]').click();

    // error should not appear on first sign up
    await expect(page).toHaveURL(/\/confirm/);
    await expect(page.locator('.Toastify__toast-body')).toHaveCount(0);

    // second sign up
    await page.goto('/signup');
    await page.locator('input[type="email"]').fill(user_new.email);
    await page.locator('input[type="password"]').fill(user_new.password);
    await page.locator('button[type="submit"]').click();

    // error should appear on second sign up
    await expect(
      getToastByContent(page, 'For security purposes')
    ).toBeVisible();
  });

  test('displays error if password is less than 6 characters', async ({
    page,
  }) => {
    await page.goto('/signup');

    await page.locator('input[type="email"]').fill(user_new.email);
    await page.locator('input[type="password"]').fill('a');

    await page.locator('button[type="submit"]').click();

    await expect(
      getToastByContent(page, 'Password should be at least 6 characters')
    ).toBeVisible();
  });

  test('displays built-in browser signup validation errors', async ({
    page,
  }) => {
    await page.goto('/signup');

    // These validations are generated using the required HTML attribute on the form inputs

    // Check input types are correct and required attributes are present
    await expect(page.locator('input[type="email"]:required')).toBeAttached();
    await expect(
      page.locator('input[type="password"]:required')
    ).toBeAttached();

    // Submit form with empty username and password
    await page.locator('button[type="submit"]').click();

    // Check for empty field validation error
    await expect(page.locator('input:invalid').first()).toBeAttached();

    // Since the validation error was present the form inputs were correctly setup

    // The browser will also correctly show the other validation errors for those input types
  });

  test('removes cookie when user logs out', async ({ page, context }) => {
    await page.goto('/');
    const { supabase, storage } = await signIn(user.email, user.password);
    await page.evaluate((entries) => {
      for (const [key, value] of Object.entries(entries)) {
        window.localStorage.setItem(key, value);
      }
    }, storage);

    await page.goto('/login');
    await expect(page).toHaveURL(/\/app/);

    // Sign out on the server, then clear the session from the browser
    await supabase.auth.signOut();
    await page.evaluate((keys) => {
      keys.forEach((key) => window.localStorage.removeItem(key));
    }, Object.keys(storage));

    await page.goto('/login');

    await expect(page).toHaveURL(/\/login/);
    const cookies = await context.cookies();
    expect(
      cookies.find((cookie) => cookie.name === 'supabase.auth.token')
    ).toBeUndefined();
  });
});
