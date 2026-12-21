# AGENTS.md

Notabase is a note-taking app built with Next.js (pages router), Supabase (auth, Postgres, storage), Slate (editor), Zustand (state) and Stripe (billing). It is deployed on Vercel.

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
- End-to-end tests (Playwright) need a local Supabase in Docker. Each checkout gets its own, with its own ports. See the README.

## Conventions

- Import from the repo root, without relative paths: `import { useStore } from 'lib/store'`.
- Unit tests live in `__tests__/`, mirroring the source path. Shared mocks are in `__mocks__/`.
- In API routes, get the user from `getAuthenticatedUser` in `lib/server/getAuthenticatedUser.ts`, never from the request body.
- `next.config.js` sets `trailingSlash: true`, so API URLs end in `/`.
- When the database schema changes, add a migration in `supabase/migrations/` and update `scripts/schema.sql` (the full schema for self-hosting) and `types/supabase.ts` (maintained by hand). Local Supabase builds its database from `scripts/schema.sql` and skips migrations; `[remotes.production]` in `supabase/config.toml` keeps them on for `supabase db push` to production. Production deploys apply pending migrations before the build (`scripts/migrate.js`, run from `vercel.json`), so a migration goes live before the code that needs it: keep migrations compatible with the code already running.

## Public repository

Everything pushed to GitHub is public: pull request descriptions, commit messages, review replies and code comments.

- Keep PR descriptions and commit messages short. Say what changed and how it was tested.
- Leave out business context: conversion rates, signup or user counts, revenue, analytics findings, or the commercial reason for a change.
- Keep code comments about the code. Explain why something non-obvious is done, not the story behind the change.
