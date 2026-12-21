import { useEffect, type JSX } from 'react';
import { getServiceWorker } from 'lib/serviceWorker';

type Props = {
  children: JSX.Element;
};

export default function ServiceWorker(props: Props) {
  const { children } = props;

  useEffect(() => {
    const wb = getServiceWorker();
    if (!wb) return;

    // Show a banner when a service worker has updated and is waiting to install
    const showUpdateBanner = () => {
      const updateBanner = document.getElementById('update-banner');
      if (updateBanner) {
        updateBanner.classList.replace('hidden', 'block');
      }
    };

    wb.addEventListener('waiting', showUpdateBanner);

    // Register service worker. Registration fails in some browsers (private
    // mode, network errors, webviews); the app works without it, so don't
    // let the rejection go unhandled.
    wb.register().catch(() => {});
  }, []);

  return children;
}
