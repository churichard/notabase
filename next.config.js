/* oxlint-disable typescript/no-var-requires */
const { PHASE_DEVELOPMENT_SERVER } = require('next/constants');
const { withPostHogConfig } = require('@posthog/nextjs-config');

const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

const config = (phase) => {
  const isDev = phase === PHASE_DEVELOPMENT_SERVER;

  /**
   * @type {import('next').NextConfig}
   */
  let config = withBundleAnalyzer({
    // Stop `next dev` from adding its own instructions to AGENTS.md
    agentRules: false,
    experimental: { esmExternals: true, agentUpgrade: false },
    trailingSlash: true,
    // uuid and dnd-kit's signals library load as ES modules; listing them here
    // also makes next/jest transform them
    transpilePackages: ['uuid', '@preact/signals-core'],
    i18n: {
      locales: ['en-US'],
      defaultLocale: 'en-US',
    },
    env: {
      BASE_URL: isDev ? 'http://localhost:3000' : 'https://notabase.io',
    },
  });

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
