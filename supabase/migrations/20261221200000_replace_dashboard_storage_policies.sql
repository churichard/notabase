-- user-assets access was set up in the dashboard with one policy per action.
-- These policies let any signed-in user upload to their own folder, so they
-- bypass the Pro-only upload check in "Access to user's file uploads" (added in
-- 20260711120000). That policy covers the same folder rule for every action,
-- so dropping these leaves reads and deletes unchanged and limits uploads.
drop policy if exists "Give users access to own folder 10fq7k5_0" on storage.objects;
drop policy if exists "Give users access to own folder 10fq7k5_1" on storage.objects;
drop policy if exists "Give users access to own folder 10fq7k5_2" on storage.objects;
drop policy if exists "Give users access to own folder 10fq7k5_3" on storage.objects;
