-- Set by an admin to take a site offline. is_active can't be used for this
-- because the subscription trigger overwrites it.
alter table public.sites
  add column if not exists suspended_at timestamptz;

revoke insert, update, delete, truncate
  on public.sites from anon, authenticated;

drop policy if exists "Users can read their own site" on public.sites;
create policy "Users can read their own site" on public.sites
  for select using ((select auth.uid()) = user_id);

-- Public notes can only be read while their site is live
drop policy if exists "Enable select for public notes" on public.notes;
create policy "Enable select for public notes" on public.notes
  for select using (
    visibility = 'public'::public.visibility
    and exists (
      select 1
      from public.sites
      where sites.user_id = notes.user_id
        and sites.is_active
        and sites.suspended_at is null
    )
  );

-- Published pages read through these functions, so a visitor needs a site's id
-- to see its notes
create or replace function public.get_published_site(site_id uuid)
returns table (id uuid, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select sites.id, sites.created_at
  from public.sites
  where sites.id = site_id
    and sites.is_active
    and sites.suspended_at is null;
$$;

create or replace function public.get_published_notes(site_id uuid)
returns table (
  id uuid,
  title text,
  content jsonb,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    notes.id,
    notes.title::text,
    notes.content,
    notes.created_at,
    notes.updated_at
  from public.sites
  join public.notes on notes.user_id = sites.user_id
  where sites.id = site_id
    and sites.is_active
    and sites.suspended_at is null
    and notes.visibility = 'public'::public.visibility;
$$;

revoke all on function public.get_published_site(uuid) from public;
revoke all on function public.get_published_notes(uuid) from public;
grant execute on function public.get_published_site(uuid)
  to anon, authenticated;
grant execute on function public.get_published_notes(uuid)
  to anon, authenticated;
