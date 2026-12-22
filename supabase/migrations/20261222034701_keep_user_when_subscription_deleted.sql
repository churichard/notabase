-- Deleting a subscription used to delete the user's row, and their note tree
-- with it. Clear the reference instead.
alter table public.users
  drop constraint if exists users_subscription_id_fkey,
  add constraint users_subscription_id_fkey foreign key (subscription_id)
    references public.subscriptions(id) on delete set null;
