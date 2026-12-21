import type { CaptureResult } from 'posthog-js';
import {
  redactAuthTokens,
  redactAuthTokensInString,
} from 'utils/redactAuthTokens';

describe('redactAuthTokensInString', () => {
  it('redacts a Supabase session in the URL hash', () => {
    expect(
      redactAuthTokensInString(
        'https://notabase.io/app/#access_token=eyJabc.def&expires_at=1&refresh_token=r3fr35h&token_type=bearer&type=signup'
      )
    ).toBe(
      'https://notabase.io/app/#access_token=redacted&expires_at=1&refresh_token=redacted&token_type=bearer&type=signup'
    );
  });

  it('redacts one-time tokens in the query string', () => {
    expect(
      redactAuthTokensInString(
        'https://notabase.io/resetting-password/?token_hash=abc123&type=recovery'
      )
    ).toBe(
      'https://notabase.io/resetting-password/?token_hash=redacted&type=recovery'
    );
    expect(
      redactAuthTokensInString('https://x.supabase.co/auth/v1/verify?token=abc')
    ).toBe('https://x.supabase.co/auth/v1/verify?token=redacted');
  });

  it('keeps error details and unrelated URLs', () => {
    const errorUrl =
      'https://notabase.io/app/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid';
    expect(redactAuthTokensInString(errorUrl)).toBe(errorUrl);
    expect(redactAuthTokensInString('https://notabase.io/pricing')).toBe(
      'https://notabase.io/pricing'
    );
  });
});

describe('redactAuthTokens', () => {
  it('redacts URL properties and person properties', () => {
    const url = 'https://notabase.io/app/#access_token=a&refresh_token=b';
    const event = {
      uuid: '1',
      event: '$pageview',
      properties: { $current_url: url, $session_entry_url: url, count: 2 },
      $set: { $current_url: url },
      $set_once: { $initial_current_url: url },
    } as CaptureResult;

    const redacted =
      'https://notabase.io/app/#access_token=redacted&refresh_token=redacted';
    expect(redactAuthTokens(event)).toEqual({
      uuid: '1',
      event: '$pageview',
      properties: {
        $current_url: redacted,
        $session_entry_url: redacted,
        count: 2,
      },
      $set: { $current_url: redacted },
      $set_once: { $initial_current_url: redacted },
    });
  });

  it('passes through null', () => {
    expect(redactAuthTokens(null)).toBeNull();
  });
});
