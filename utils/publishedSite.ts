const NEW_SITE_MS = 30 * 24 * 60 * 60 * 1000;

/** New sites are kept out of search results, so spam gains nothing from them. */
export const isNewSite = (createdAt: string, now = Date.now()) =>
  now - Date.parse(createdAt) < NEW_SITE_MS;
