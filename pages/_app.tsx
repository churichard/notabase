import Head from 'next/head';
import Router from 'next/router';
import { useEffect, type ReactNode } from 'react';
import { ToastContainer } from 'react-toastify';
import NProgress from 'nprogress';
import type { AppProps } from 'next/app';
import { Inter } from 'next/font/google';
import { ProvideAuth } from 'utils/useAuth';
import { initializePostHog } from 'utils/posthog';
import ServiceWorker from 'components/ServiceWorker';
import PublishLayout from 'components/PublishLayout';
import 'styles/styles.css';
import 'styles/nprogress.css';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

Router.events.on('routeChangeStart', () => NProgress.start());
Router.events.on('routeChangeComplete', () => NProgress.done());
Router.events.on('routeChangeError', () => NProgress.done());

type Props = AppProps & {
  Component: { getLayout?: (page: ReactNode) => ReactNode };
};

export default function MyApp({ Component, pageProps, router }: Props) {
  useEffect(() => {
    initializePostHog();
  }, []);

  let children;
  if (Component.getLayout) {
    children = Component.getLayout(<Component {...pageProps} />);
  } else if (router.pathname.startsWith('/publish')) {
    children = (
      <PublishLayout>
        <Component {...pageProps} />
      </PublishLayout>
    );
  } else {
    children = (
      <main className={`${inter.variable} font-display`}>
        <Component {...pageProps} />
      </main>
    );
  }

  return (
    <>
      <Head>
        <title>
          Notabase | Powerful and easy-to-use note-taking app for networked
          thinking
        </title>
      </Head>
      <ServiceWorker>
        <ProvideAuth>{children}</ProvideAuth>
      </ServiceWorker>
      <ToastContainer
        position="top-center"
        hideProgressBar
        newestOnTop={true}
        theme="colored"
      />
    </>
  );
}
