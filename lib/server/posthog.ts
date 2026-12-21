import { createHash } from 'crypto';

const POSTHOG_HOST =
  process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com';

/**
 * Turns a key such as a Stripe event id into a stable UUID. PostHog merges
 * events with the same uuid, name, distinct id and day, so a webhook that
 * Stripe retries is only counted once.
 */
const toStableUuid = (key: string) => {
  const hash = createHash('sha256').update(key).digest('hex');
  const variant = ((parseInt(hash[16], 16) & 0x3) | 0x8).toString(16);
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    `4${hash.slice(13, 16)}`,
    `${variant}${hash.slice(17, 20)}`,
    hash.slice(20, 32),
  ].join('-');
};

type ServerEvent = {
  event: string;
  distinctId: string;
  properties?: Record<string, unknown>;
  timestamp?: Date;
  dedupeKey?: string;
};

/**
 * Sends one event to PostHog from the server. Failures are logged and
 * swallowed: analytics must never break billing.
 */
export const capturePostHogServerEvent = async ({
  event,
  distinctId,
  properties,
  timestamp,
  dedupeKey,
}: ServerEvent) => {
  const apiKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  // Only production sends events, so local webhook tests stay out of the analytics.
  if (process.env.NODE_ENV !== 'production' || !apiKey) {
    return;
  }

  try {
    const res = await fetch(`${POSTHOG_HOST}/i/v0/e/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: apiKey,
        event,
        distinct_id: distinctId,
        properties,
        timestamp: (timestamp ?? new Date()).toISOString(),
        ...(dedupeKey ? { uuid: toStableUuid(dedupeKey) } : {}),
      }),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      console.error(`PostHog capture of ${event} failed: ${res.status}`);
    }
  } catch (e) {
    console.error(`PostHog capture of ${event} failed`, e);
  }
};
