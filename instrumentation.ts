import * as Sentry from '@sentry/nextjs';

export function register() {
  const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;

  if (dsn) {
    Sentry.init({
      dsn,
      tracesSampleRate: 0,
      enabled: process.env.NODE_ENV === 'production',
      // The EmailOctopus delete endpoint takes the API key in the query
      // string, so keep outgoing request URLs to that host out of breadcrumbs.
      beforeBreadcrumb(breadcrumb) {
        const url = breadcrumb.data?.url;
        return typeof url === 'string' && isEmailOctopusUrl(url)
          ? null
          : breadcrumb;
      },
    });
  }
}

export const onRequestError = Sentry.captureRequestError;

const isEmailOctopusUrl = (url: string) => {
  try {
    const { hostname } = new URL(url);
    return (
      hostname === 'emailoctopus.com' || hostname.endsWith('.emailoctopus.com')
    );
  } catch {
    return false;
  }
};
