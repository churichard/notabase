import type { CaptureResult, Properties } from 'posthog-js';

// Supabase email links put the session (or a one-time token) in the URL, e.g.
// /app#access_token=...&refresh_token=...&type=signup. PostHog can capture the
// URL before supabase-js strips it, so redact these values before sending.
const AUTH_TOKEN_PARAM =
  /([?#&])(access_token|refresh_token|provider_token|provider_refresh_token|token_hash|token)=[^&#]*/g;

export const redactAuthTokensInString = (value: string) =>
  value.replace(AUTH_TOKEN_PARAM, '$1$2=redacted');

const redactProperties = (properties?: Properties) => {
  if (!properties) {
    return;
  }
  for (const [key, value] of Object.entries(properties)) {
    if (typeof value === 'string') {
      properties[key] = redactAuthTokensInString(value);
    }
  }
};

export const redactAuthTokens = (event: CaptureResult | null) => {
  if (event) {
    redactProperties(event.properties);
    redactProperties(event.$set);
    redactProperties(event.$set_once);
  }
  return event;
};
