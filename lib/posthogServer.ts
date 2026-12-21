import { PostHog } from 'posthog-node';

let posthogServer: PostHog | null | undefined;

/**
 * Returns the server-side PostHog client, or null when no PostHog key is set
 * or outside production, so local dev stays out of the analytics.
 * Only import this from the Node.js runtime.
 */
export const getPostHogServer = () => {
  if (posthogServer === undefined) {
    posthogServer =
      process.env.NODE_ENV === 'production' &&
      process.env.NEXT_PUBLIC_POSTHOG_KEY
        ? new PostHog(process.env.NEXT_PUBLIC_POSTHOG_KEY, {
            host:
              process.env.NEXT_PUBLIC_POSTHOG_HOST ||
              'https://us.i.posthog.com',
            // Serverless functions can stop right after a request, so send each
            // event immediately instead of batching
            flushAt: 1,
            flushInterval: 0,
            // Captures uncaught exceptions and unhandled promise rejections
            enableExceptionAutocapture: true,
          })
        : null;
  }

  return posthogServer;
};
