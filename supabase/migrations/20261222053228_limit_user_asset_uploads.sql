-- Suspended users can't upload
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

-- 20 MB, images only. SVG is left out because it can contain scripts. Keep the
-- list in sync with constants/uploads.ts.
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'storage schema not found, skipping bucket limits';
    return;
  end if;

  update storage.buckets
  set
    file_size_limit = 20971520,
    allowed_mime_types = array[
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
  where id = 'user-assets';
end;
$$;
