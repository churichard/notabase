import { getSafeRedirectUrl } from 'utils/url';

const BASE_URL = 'https://notabase.io';

describe('getSafeRedirectUrl', () => {
  it('keeps same-site paths, including query and hash', () => {
    expect(
      getSafeRedirectUrl(BASE_URL, '/app/note/abc?stack=def#0-1').toString()
    ).toBe('https://notabase.io/app/note/abc?stack=def#0-1');
  });

  it.each([
    '.evil.com',
    '@evil.com',
    '//evil.com',
    '/\\evil.com',
    'https://evil.com',
    'javascript:alert(1)',
    '',
    undefined,
    null,
    42,
  ])('falls back to /app for %p', (redirectPath) => {
    expect(getSafeRedirectUrl(BASE_URL, redirectPath).toString()).toBe(
      'https://notabase.io/app'
    );
  });
});
