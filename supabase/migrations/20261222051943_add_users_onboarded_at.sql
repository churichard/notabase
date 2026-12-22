-- When a user was given their starter notes. The app creates the notes for
-- anyone whose value is null. The default marks existing users as done, and new
-- users too while the on_public_user_created trigger still creates the notes.
alter table public.users
  add column if not exists onboarded_at timestamptz default now();
