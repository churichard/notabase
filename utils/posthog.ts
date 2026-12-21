import type { PostHog, Properties } from 'posthog-js';
import { redactAuthTokens } from 'utils/redactAuthTokens';

let posthogPromise: Promise<PostHog | null> | undefined;

// Only production builds send events, so local dev stays out of the analytics.
const loadPostHog = () => {
  if (
    typeof window === 'undefined' ||
    process.env.NODE_ENV !== 'production' ||
    !process.env.NEXT_PUBLIC_POSTHOG_KEY
  ) {
    return Promise.resolve(null);
  }

  if (!posthogPromise) {
    posthogPromise = import('posthog-js')
      .then(({ default: posthog }) => {
        if (!posthog.__loaded) {
          posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY as string, {
            api_host:
              process.env.NEXT_PUBLIC_POSTHOG_HOST ||
              'https://us.i.posthog.com',
            defaults: '2025-05-24',
            capture_exceptions: true,
            mask_all_text: true,
            property_denylist: ['title'],
            before_send: redactAuthTokens,
          });
        }

        return posthog;
      })
      .catch(() => null);
  }

  return posthogPromise;
};

export const initializePostHog = () => {
  void loadPostHog();
};

export const capturePostHogEvent = (
  eventName: string,
  properties?: Properties
) => {
  void loadPostHog().then((posthog) => posthog?.capture(eventName, properties));
};

/**
 * Ties this browser's events to the Supabase user id, the same id the Stripe
 * webhook sends server-side events with. No email or other personal details
 * are sent.
 */
export const identifyPostHogUser = (userId: string) => {
  void loadPostHog().then((posthog) => {
    if (posthog && posthog.get_distinct_id() !== userId) {
      posthog.identify(userId);
    }
  });
};

export const resetPostHogUser = () => {
  void loadPostHog().then((posthog) => posthog?.reset());
};

export const capturePostHogException = (error: unknown) => {
  void loadPostHog().then((posthog) => posthog?.captureException(error));
};
