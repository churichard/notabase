-- Published pages read through get_published_site and get_published_notes, so
-- the tables no longer need to be readable by everyone
drop policy if exists "Enable select for public notes" on public.notes;
drop policy if exists "Enable read access to the public" on public.sites;
