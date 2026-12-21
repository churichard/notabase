/* oxlint-disable typescript/no-var-requires */
const { PHASE_DEVELOPMENT_SERVER } = require('next/constants');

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

const isSentryEnabled = !!(
  process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN
);
const { withSentryConfig } = require('@sentry/nextjs');

const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

const SentryWebpackPluginOptions = {
  // Additional config options for the Sentry Webpack plugin. Keep in mind that
  // the following options are set automatically, and overriding them is not
  // recommended:
  //   release, url, org, project, authToken, configFile, stripPrefix,
  //   urlPrefix, include, ignore

  silent: true, // Suppresses all logs
  // For all available options, see:
  // https://github.com/getsentry/sentry-webpack-plugin#options.
};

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

module.exports = isSentryEnabled
  ? withSentryConfig(config, SentryWebpackPluginOptions)
  : config;
