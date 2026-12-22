import classNames from 'classnames';
import Head from 'next/head';
import { useEffect, useState, cloneElement, ReactElement } from 'react';
import colors from 'tailwindcss/colors';
import { useRouter } from 'next/router';
import { useStore } from 'lib/store';
import supabase from 'lib/supabase';
import type { PublishedSite } from 'types/supabase';
import PageLoading from './PageLoading';

// Postgres's invalid_text_representation, for a site id that isn't a uuid
const INVALID_ID_ERROR_CODE = '22P02';

type Props = {
  // The publish page, which receives these props through cloneElement
  children: ReactElement<{
    site: PublishedSite | null;
  }>;
};

export default function PublishLayout(props: Props) {
  const { children } = props;
  const darkMode = useStore((state) => state.darkMode);
  const appContainerClassName = classNames('h-screen', { dark: darkMode });

  const router = useRouter();
  const {
    query: { siteId },
  } = router;

  // Undefined while loading, null if the site doesn't exist or isn't live
  const [site, setSite] = useState<PublishedSite | null | undefined>();

  useEffect(() => {
    if (typeof siteId !== 'string') {
      return;
    }
    let isCurrent = true;
    const fetchSite = async () => {
      const { data, error } = await supabase
        .rpc('get_published_site', { site_id: siteId })
        .maybeSingle();
      // Keep loading on an outage, so search engines don't see a missing page.
      // An invalid id is an error too, but that page really doesn't exist.
      if (isCurrent && (!error || error.code === INVALID_ID_ERROR_CODE)) {
        setSite(data);
      }
    };
    fetchSite();
    return () => {
      isCurrent = false;
    };
  }, [siteId]);

  const head = (
    <Head>
      <meta
        name="theme-color"
        content={darkMode ? colors.neutral[900] : colors.white}
      />
    </Head>
  );

  if (site === undefined) {
    return (
      <>
        {head}
        <PageLoading />
      </>
    );
  } else {
    return (
      <>
        {head}
        <div id="app-container" className={appContainerClassName}>
          <div className="flex h-full w-full dark:bg-gray-900">
            <div className="relative flex flex-1 flex-col overflow-y-hidden">
              {cloneElement(children, { site })}
            </div>
          </div>
        </div>
      </>
    );
  }
}
