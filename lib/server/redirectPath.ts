/**
 * Returns the path when it stays on this site, or /app otherwise, so Stripe
 * redirects can't be pointed at another domain.
 */
export const getSafeRedirectPath = (path: unknown) =>
  typeof path === 'string' && path.startsWith('/') && !path.startsWith('//')
    ? path
    : '/app';
