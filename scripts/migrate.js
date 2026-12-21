/* oxlint-disable typescript/no-var-requires */
// Applies pending Supabase migrations to the production database. Vercel runs
// this before `npm run build` (see vercel.json), so a failed migration fails the
// deploy and the new code never goes live against an unmigrated database.
const { spawnSync } = require('child_process');

if (process.env.VERCEL_ENV !== 'production') {
  console.log('Skipping database migrations outside production builds.');
  process.exit(0);
}

const dbUrl = process.env.SUPABASE_DB_URL;
if (!dbUrl) {
  console.error(
    'SUPABASE_DB_URL is not set. Add the production session pooler connection string to the Vercel project so migrations can run.'
  );
  process.exit(1);
}

const result = spawnSync(
  'npx',
  [
    '--no-install',
    'supabase',
    'db',
    'push',
    `--remote=${dbUrl}`,
    // Apply migrations older than the newest applied one too, such as a
    // migration from a branch that merged after a newer one.
    '--include-all',
    '--skip-vault',
    '--yes',
  ],
  {
    stdio: 'inherit',
    // supabase/config.toml turns migrations off for local databases, and a
    // database URL doesn't match the [remotes.production] override.
    env: { ...process.env, SUPABASE_DB_MIGRATIONS_ENABLED: 'true' },
  }
);

process.exit(result.status ?? 1);
