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
- For UI changes, take screenshots before and after, and record a video of anything that moves or responds to input. Playwright can do both. Show them to the user, and don't commit them.

## Database changes

Every change to the production database goes through a migration in `supabase/migrations/`. Don't change tables, functions, policies or storage settings in the Supabase dashboard: those edits never reach the repo, and later migrations get written against a schema that isn't really there.

- Create the file with `supabase migration new <name>` so it gets a real timestamp. Migrations run in filename order.
- Update the full-schema files in the same change: `scripts/schema.sql` for tables and functions, and `scripts/storage-setup.sql` for the storage bucket and its policies. Self-hosters set up their database from these files, not from the migrations.
- Then regenerate `types/database.ts` from a local database built from those files: `supabase start` (or `supabase db reset` if it's already running), then `npm run db:types`. Don't edit that file by hand. CI fails if it's out of date.
- Import database types from `types/supabase.ts`. It wraps the generated types and adds the ones the generator can't know, such as the shape of a `jsonb` column.
- Production deploys apply pending migrations before the build (`scripts/migrate.js`, run from `vercel.json`). A failed migration fails the deploy and the previous version stays live.
- A migration goes live before the code that uses it, while the old code is still serving requests. Keep each one compatible with the running code: add columns, tables and functions first, and drop or rename them in a later change once nothing uses them.
- Write migrations so they can run more than once: `create or replace function`, `create table if not exists`, `drop policy if exists` before `create policy`. A migration can then be applied to a database that already has part of the change.
- Local Supabase builds its database from `scripts/schema.sql` and `scripts/seed.sql` and skips migrations (`[db.migrations]` in `supabase/config.toml`; `[remotes.production]` turns them back on for production). So `supabase start` never runs your migration. To check it, run it against the local database, then run it again to confirm it can rerun: `eval "$(supabase status --env --output-format text)" && psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/<file>.sql`.
- Don't edit a migration that has already been merged. Production has recorded it as applied and won't run it again. Write a new one instead.

## Public repository

Everything pushed to GitHub is public: pull request descriptions, commit messages, review replies and code comments.

- Keep PR descriptions and commit messages short. Say what changed and how it was tested.
- Leave out business context: conversion rates, signup or user counts, revenue, analytics findings, or the commercial reason for a change.
- Keep code comments about the code. Explain why something non-obvious is done, not the story behind the change.
