type Response = { error: unknown; status?: number };

/**
 * Whether a request failed for a reason that can go away by itself: the server
 * couldn't be reached (0), the session was being refreshed (401), or the server
 * was too slow, busy or down.
 */
const isTemporaryError = ({ error, status }: Response) =>
  !!error &&
  status !== undefined &&
  (status === 0 || [401, 408, 429].includes(status) || status >= 500);

export default isTemporaryError;
