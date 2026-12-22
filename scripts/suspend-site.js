/* oxlint-disable typescript/no-var-requires */
// Takes a published site offline, or puts it back:
//
//   node --env-file=.env.local scripts/suspend-site.js <site id or page url>
//   node --env-file=.env.local scripts/suspend-site.js <site id or page url> --restore
//
// The site's files move to suspended/<user id>/, because a signed url keeps
// working for as long as its file stays at the same path. If it fails partway,
// run it again to finish.
const { createClient } = require('@supabase/supabase-js');

const BUCKET = 'user-assets';
const PAGE_SIZE = 100;
const SITE_ID_PATTERN =
  /^(?:.*\/publish\/)?([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:[/?#].*)?$/i;

const moveFiles = async (supabase, from, to) => {
  const bucket = supabase.storage.from(BUCKET);
  let numOfFiles = 0;
  for (;;) {
    // Always list from the start, since each pass moves what it listed
    const { data, error } = await bucket.list(from, { limit: PAGE_SIZE });
    if (error) {
      throw error;
    }
    // Folders have no id
    const files = data.filter((file) => file.id);
    if (files.length === 0) {
      return numOfFiles;
    }
    for (const { name } of files) {
      const { error } = await bucket.move(`${from}/${name}`, `${to}/${name}`);
      if (error) {
        throw error;
      }
      numOfFiles++;
    }
  }
};

const setSuspendedAt = async (supabase, siteId, suspendedAt) => {
  const { error } = await supabase
    .from('sites')
    .update({ suspended_at: suspendedAt })
    .eq('id', siteId);
  if (error) {
    throw error;
  }
};

const main = async () => {
  const args = process.argv.slice(2);
  const isRestore = args.includes('--restore');
  const targets = args.filter((arg) => arg !== '--restore');
  const siteId = targets.length === 1 && SITE_ID_PATTERN.exec(targets[0])?.[1];
  if (!siteId) {
    throw new Error('Usage: suspend-site.js <site id or page url> [--restore]');
  }

  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_KEY: key } =
    process.env;
  if (!url || !key) {
    throw new Error(
      'Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_KEY, for example with node --env-file=.env.local'
    );
  }

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { data: site, error } = await supabase
    .from('sites')
    .select('id, user_id, suspended_at')
    .eq('id', siteId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!site) {
    throw new Error(`There is no site with the id ${siteId}.`);
  }

  const liveFolder = site.user_id;
  const suspendedFolder = `suspended/${site.user_id}`;

  if (isRestore) {
    const numOfFiles = await moveFiles(supabase, suspendedFolder, liveFolder);
    await setSuspendedAt(supabase, siteId, null);
    console.log(`Restored site ${siteId} and ${numOfFiles} files.`);
  } else {
    // Suspend first, so the user can't upload while their files are moving
    if (!site.suspended_at) {
      await setSuspendedAt(supabase, siteId, new Date().toISOString());
    }
    const numOfFiles = await moveFiles(supabase, liveFolder, suspendedFolder);
    console.log(`Suspended site ${siteId} and moved ${numOfFiles} files.`);
  }
};

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
