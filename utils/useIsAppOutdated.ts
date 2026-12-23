import { useEffect, useState } from 'react';
import { APP_VERSION } from 'constants/appVersion';

const MIN_CHECK_INTERVAL_MS = 60 * 1000;
const CHECK_INTERVAL_MS = 60 * 60 * 1000;

/**
 * Whether this tab runs a version of the app that is too old to use. It's false
 * if that can't be checked, such as when the user is offline.
 */
export default function useIsAppOutdated() {
  const [isOutdated, setIsOutdated] = useState(false);

  useEffect(() => {
    if (isOutdated) return;

    let lastCheckedAt = -Infinity;
    const check = async () => {
      if (
        document.visibilityState === 'hidden' ||
        Date.now() - lastCheckedAt < MIN_CHECK_INTERVAL_MS
      ) {
        return;
      }
      lastCheckedAt = Date.now();
      try {
        const res = await fetch('/api/version/', { cache: 'no-store' });
        const { minVersion } = await res.json();
        if (minVersion > APP_VERSION) setIsOutdated(true);
      } catch {
        // Check again the next time
        lastCheckedAt = -Infinity;
      }
    };

    void check();
    const interval = setInterval(check, CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
    };
  }, [isOutdated]);

  return isOutdated;
}
