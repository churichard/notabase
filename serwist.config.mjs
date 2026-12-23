// @ts-check
import fs from 'node:fs';
import { serwist } from '@serwist/next/config';

// `serwist build` runs after `next build` and writes public/sw.js. It doesn't
// depend on the bundler, so it works with both webpack and Turbopack.
export default serwist(
  {
    swSrc: 'worker/sw.ts',
    swDest: 'public/sw.js',
    // i18n writes prerendered pages under .next/server/pages/en-US/ and the URLs
    // Serwist derives from them have no trailing slash, so they would never match
    // a request. Precache only the offline page.
    precachePrerendered: false,
    // The default patterns include everything in public/, most of which is
    // images and videos for the homepage. List only what the app uses.
    globPatterns: [
      '.next/static/**/*.{js,css,svg,woff2}',
      'public/favicon*',
      'public/manifest.json',
    ],
    // Next requests dynamic route chunks with encoded brackets, e.g.
    // /app/note/%5BnoteId%5D-<hash>.js, so precache them under that URL
    manifestTransforms: [
      (entries) => ({
        manifest: entries.map((entry) => ({
          ...entry,
          url: entry.url.replaceAll('[', '%5B').replaceAll(']', '%5D'),
        })),
        warnings: [],
      }),
    ],
    additionalPrecacheEntries: [
      {
        url: '/_offline/',
        revision: fs.readFileSync('.next/BUILD_ID', 'utf8').trim(),
      },
    ],
    // esbuild can't lower Serwist to Next's default targets (Chrome 64,
    // Safari 12). Older browsers skip the service worker and the app still works.
    esbuildOptions: { target: 'es2020' },
  },
  // Serwist only reads these from the Next.js config. Passing them stops it
  // from loading next.config.js again, which would make the PostHog wrapper
  // create the source map release a second time.
  /** @type {any} */ ({ basePath: '', distDir: '.next', assetPrefix: '' })
);
