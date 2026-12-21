import { Serwist } from '@serwist/window';

let serviceWorker: Serwist | undefined;

// Returns the app's service worker, or undefined when it shouldn't run (dev,
// tests, server rendering, or a browser without service workers). One instance
// is shared so the update banner sees the same lifecycle events.
export function getServiceWorker() {
  if (
    process.env.NODE_ENV !== 'production' ||
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return undefined;
  }
  serviceWorker ??= new Serwist('/sw.js', { scope: '/app/' });
  return serviceWorker;
}
