/* oxlint-disable typescript/no-var-requires */
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const seed = async () => {
  // Set SEED_DB_URL to seed a local Supabase database on a non-default port.
  // This wipes the database, so it only reads this seed-specific variable.
  const client = new Client(
    process.env.SEED_DB_URL ??
      'postgres://postgres:postgres@localhost:54322/postgres'
  );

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
