import { getSafeRedirectUrl, isSafeLinkUrl } from 'utils/url';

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

describe('isSafeLinkUrl', () => {
  it.each([
    'https://example.com',
    'http://example.com',
    'mailto:person@example.com',
    'tel:+15551234567',
    'example.com/page',
    '/app',
  ])('allows %p', (url) => {
    expect(isSafeLinkUrl(url)).toBe(true);
  });

  it.each([
    'javascript:alert(1)',
    ' JavaScript:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'blob:https://example.com/id',
    'file:///etc/passwd',
  ])('rejects %p', (url) => {
    expect(isSafeLinkUrl(url)).toBe(false);
  });
});
