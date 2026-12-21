/* oxlint-disable typescript/no-var-requires */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

// The local database's port differs per checkout, so ask the Supabase CLI.
const getLocalDbUrl = () => {
  const env = execSync('supabase status --env --output-format text', {
    encoding: 'utf8',
  });
  const match = env.match(/^DB_URL=['"]?([^'"\n]+)/m);
  if (!match) {
    throw new Error('Could not find DB_URL. Is local Supabase running?');
  }
  return match[1];
};

const seed = async () => {
  // This wipes the database, so it only reads this seed-specific variable and
  // otherwise falls back to the local Supabase database.
  const client = new Client(process.env.SEED_DB_URL ?? getLocalDbUrl());

  await client.connect();

  const schema = fs
    .readFileSync(path.resolve(__dirname, './schema.sql'))
    .toString();
  await client.query(schema);

  const seed = fs
    .readFileSync(path.resolve(__dirname, './seed.sql'))
    .toString();
  await client.query(seed);

  await client.end();
};

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});
