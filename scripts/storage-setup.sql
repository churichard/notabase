-- Upload check used by the storage policy below

create or replace function public.can_upload_user_asset()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.subscriptions
    where user_id = (select auth.uid())
      and plan_id in ('pro'::public.plan_id, 'catalyst'::public.plan_id)
      and subscription_status = 'active'::public.subscription_status
      and current_period_end > now()
  )
  and not exists (
    select 1
    from public.sites
    where user_id = (select auth.uid())
      and suspended_at is not null
  );
$$;

revoke all on function public.can_upload_user_asset() from public;
grant execute on function public.can_upload_user_asset() to authenticated;


-- Create the storage bucket and its row-level-security policy. Skipped when the
-- storage schema doesn't exist, such as local Supabase started without storage.

do $setup$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'storage schema not found, skipping storage setup';
    return;
  end if;

  -- 20 MB, images only. SVG is left out because it can contain scripts. Keep
  -- the list in sync with constants/uploads.ts.
  insert into storage.buckets (id, name, file_size_limit, allowed_mime_types)
  values (
    'user-assets',
    'user-assets',
    20971520,
    array[
      'image/apng',
      'image/avif',
      'image/bmp',
      'image/gif',
      'image/heic',
      'image/heif',
      'image/jpeg',
      'image/png',
      'image/tiff',
      'image/vnd.microsoft.icon',
      'image/webp',
      'image/x-icon'
    ]
  )
  on conflict (id) do update
  set
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

  drop policy if exists "Access to user's file uploads" on storage.objects;
  create policy "Access to user's file uploads"
  on storage.objects for all
  using ((bucket_id='user-assets'::text) AND ((auth.uid())::text=(storage.foldername(name))[1]))
  with check (
    (bucket_id='user-assets'::text)
    AND ((auth.uid())::text=(storage.foldername(name))[1])
    AND public.can_upload_user_asset()
  );
end;
$setup$;
