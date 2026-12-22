// Adapted from https://stackoverflow.com/a/43467144
export const isUrl = (str: string) => {
  let url;

  try {
    url = new URL(str);
  } catch (_) {
    return false;
  }

  return url.protocol === 'http:' || url.protocol === 'https:';
};

const LINK_PROTOCOLS = ['http:', 'https:', 'mailto:', 'tel:'];

/**
 * Whether a link in a note can be opened. Notes are saved straight to the
 * database, so a link can hold a url the editor would reject, such as a
 * javascript: url. Relative urls are allowed.
 */
export const isSafeLinkUrl = (url: string) => {
  try {
    const { protocol } = new URL(url, 'https://notabase.io');
    return LINK_PROTOCOLS.includes(protocol);
  } catch {
    return false;
  }
};

/**
 * Resolves a client-supplied redirect path against baseUrl. Anything that
 * isn't a path on the same origin (e.g. ".evil.com", "//evil.com",
 * "https://evil.com") falls back to /app, so it can't be used as an open
 * redirect.
 */
export const getSafeRedirectUrl = (baseUrl: string, redirectPath: unknown) => {
  const fallback = new URL('/app', baseUrl);
  if (typeof redirectPath !== 'string' || !redirectPath.startsWith('/')) {
    return fallback;
  }

  try {
    const url = new URL(redirectPath, baseUrl);
    return url.origin === fallback.origin ? url : fallback;
  } catch {
    return fallback;
  }
};

export const queryParamToArray = (
  queryParam: string | string[] | undefined
) => {
  if (!queryParam) {
    return [];
  } else if (typeof queryParam === 'string') {
    return [queryParam];
  } else {
    return queryParam;
  }
};
