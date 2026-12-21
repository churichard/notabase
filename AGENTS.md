# AGENTS.md

Notabase is a note-taking app built with Next.js (pages router), Supabase (auth, Postgres, storage), Slate (editor), Zustand (state), Stripe (billing) and PostHog (analytics and error tracking). It is deployed on Vercel.

<!-- Keep this file short. Add a line when an agent gets something wrong twice, and delete lines that go stale. CLAUDE.md is a symlink to this file. -->

## Commands

- Install: `npm install`. New git worktrees have no `node_modules`, so install before running anything.
- Dev server: `npm run dev` (port 3000).
- Checks (CI runs all four, so run them before you finish):
  - `npm run typecheck`
  - `npm run lint`: oxlint with `--deny-warnings`, so warnings fail too
  - `npm run format:check`: oxfmt. `npm run format` fixes formatting.
  - `npm test`: Jest. Run one file with `npx jest path/to/file.test.ts`.
- `npm run build` needs Supabase env vars. Without `.env.local`, pass placeholders: `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co NEXT_PUBLIC_SUPABASE_KEY=x SUPABASE_SERVICE_KEY=x npm run build`.
- Cypress tests need a local Supabase in Docker. See the README.

## Conventions

- Import from the repo root, without relative paths: `import { useStore } from 'lib/store'`.
- Unit tests live in `__tests__/`, mirroring the source path. Shared mocks are in `__mocks__/` and mapped in `jest.config.js`. Jest runs in jsdom because the mocks loaded by `jest.setup.js` need `window`, so don't switch a test to the node environment.
- Client analytics go through `utils/posthog.ts`. Server-side events go through `lib/server/posthog.ts`, and server errors go through `lib/posthogServer.ts`. PostHog only sends from production builds.
- Open the upgrade modal with `openUpgradeModal(source)` from `lib/store.ts`, so the paywall source is tracked.
- When the database schema changes, add a migration in `supabase/migrations/` and update `scripts/schema.sql` (the full schema for self-hosting) and `types/supabase.ts` (maintained by hand).

## API routes (`pages/api/`)

- After sending a response, `return`. Falling through has caused "write after end" crashes.
- Get the user from `getAuthenticatedUser` in `lib/server/getAuthenticatedUser.ts`, never from the request body. The client sends the access token from `lib/api/getAuthHeaders.ts`.
- Build redirect URLs with `getSafeRedirectUrl` from `utils/url.ts`.
- `next.config.js` sets `trailingSlash: true`, so API URLs end in `/` (for example `/api/stripe-webhook/`).

## Stripe

- Use the shared client in `lib/server/stripe.ts`. It pins the API version.
- The webhook endpoint still receives events in an older API version's shape. Read only ids from `event.data.object`, then fetch the current object from Stripe. The helpers are in `lib/server/stripeSubscription.ts`.
- Price ids for dev (test mode) and production are in `constants/pricing.ts`.
- In dev, `BASE_URL` is hard-coded to `http://localhost:3000` in `next.config.js`, so Stripe redirects there even when the dev server runs on another port.
- Test webhooks locally in test mode only: `stripe listen --events checkout.session.completed,invoice.paid,invoice.payment_failed,customer.subscription.updated,customer.subscription.deleted --forward-to localhost:3000/api/stripe-webhook/`, with `STRIPE_WEBHOOK_SECRET` set to the secret it prints.

## Secrets

- Never read, print or commit `.env.local` or `.env.test`. Pass a secret to a command as an environment variable instead.

## Public repository

Everything pushed to GitHub is public: pull request descriptions, commit messages, review replies and code comments.

- Keep PR descriptions and commit messages short. Say what changed and how it was tested.
- Leave out business context: conversion rates, signup or user counts, revenue, analytics findings, or the commercial reason for a change.
- Keep code comments about the code. Explain why something non-obvious is done, not the story behind the change.
