import { useEffect, useState } from 'react';
import { getServiceWorker } from 'lib/serviceWorker';

/**
 * Registers the service worker, and offers to reload when a new version of it
 * is waiting.
 *
 * Installing the worker downloads the whole app, so this is only rendered once
 * the app has loaded. Other pages don't use the worker, and an earlier download
 * would compete with the app's own requests.
 */
export default function UpdateBanner() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker>();

  useEffect(() => {
    const wb = getServiceWorker();
    if (!wb) return;

    const onWaiting = (event: { sw?: ServiceWorker }) =>
      setWaitingWorker(event.sw);
    wb.addEventListener('waiting', onWaiting);

    // Registration fails in some browsers (private mode, network errors,
    // webviews); the app works without it, so don't let the rejection go
    // unhandled.
    wb.register().catch(() => {});

    return () => wb.removeEventListener('waiting', onWaiting);
  }, []);

  if (!waitingWorker) return null;

  return (
    <button
      className="w-full bg-blue-300 py-1 text-center font-semibold text-blue-900"
      onClick={() => activateAndReload(waitingWorker)}
    >
      A new version of Notabase is available. Click here to reload the app.
    </button>
  );
}

const activateAndReload = (worker: ServiceWorker) => {
  // Another tab may have activated it already
  if (worker.state !== 'installed') {
    window.location.reload();
    return;
  }

  // The worker never takes control of a page that was opened outside of /app,
  // such as by signing in, so wait for it to activate instead
  worker.addEventListener('statechange', () => {
    if (worker.state === 'activated') window.location.reload();
  });
  getServiceWorker()?.messageSkipWaiting();
};
