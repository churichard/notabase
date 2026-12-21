/* oxlint-disable typescript/no-var-requires */
const { PHASE_DEVELOPMENT_SERVER } = require('next/constants');
const { withPostHogConfig } = require('@posthog/nextjs-config');

const withPWA = require('next-pwa')({
  dest: 'public',
  scope: '/app/',
  disable:
    process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test',
  dynamicStartUrlRedirect: '/login',
  reloadOnOnline: false,
  register: false,
  skipWaiting: false,
});

const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

const config = (phase) => {
  const isDev = phase === PHASE_DEVELOPMENT_SERVER;

  /**
   * @type {import('next').NextConfig}
   */
  let config = withPWA(
    withBundleAnalyzer({
      experimental: { esmExternals: true },
      // Linting runs through oxlint (`npm run lint`), not next build
      eslint: { ignoreDuringBuilds: true },
      trailingSlash: true,
      i18n: {
        locales: ['en-US'],
        defaultLocale: 'en-US',
      },
      env: {
        BASE_URL: isDev ? 'http://localhost:3000' : 'https://notabase.io',
      },
    })
  );

  return config;
};

// Uploads source maps to PostHog so error stack traces are readable. Builds
// without POSTHOG_PROJECT_ID skip the upload. POSTHOG_API_KEY needs the
// error_tracking:write scope. Without it, the upload uses a local
// `hog auth login`.
module.exports = withPostHogConfig(config, {
  personalApiKey: process.env.POSTHOG_API_KEY,
  projectId: process.env.POSTHOG_PROJECT_ID,
  sourcemaps: {
    enabled: !!process.env.POSTHOG_PROJECT_ID,
    releaseName: 'notabase',
    releaseVersion: process.env.VERCEL_GIT_COMMIT_SHA,
    // A failed upload logs a warning instead of blocking the deploy. The
    // source maps are still deleted so they are never published.
    failOnError: false,
  },
});
