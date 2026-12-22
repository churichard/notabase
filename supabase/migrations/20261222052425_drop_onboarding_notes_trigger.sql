-- The app now creates the starter notes for users whose onboarded_at is null.
-- Drop the default first: if a user signs up partway through, they get the
-- trigger's notes and the app only marks them as onboarded.
alter table public.users alter column onboarded_at drop default;

drop trigger if exists on_public_user_created on public.users;
drop function if exists public.create_onboarding_notes();
