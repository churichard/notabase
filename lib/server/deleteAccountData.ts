import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from 'types/supabase';
import { removeFromEmailList } from 'lib/server/emailList';

type Deps = {
  supabase: SupabaseClient<Database>;
  removeFromEmailList?: (email: string) => Promise<void>;
};

type AccountToDelete = {
  userId: string;
  email: string | undefined;
};

/**
 * Deletes everything Notabase holds about a user, in an order that can be
 * retried: the mailing-list contact first, then stored files, then database
 * rows, and the auth user last. If any step fails, the account still exists
 * and the user can try again. Every step treats "already gone" as success.
 *
 * The Stripe customer is kept on purpose as a billing record (for refunds,
 * disputes and tax), so payment history stays in Stripe after deletion.
 */
export const deleteAccountData = async (
  { userId, email }: AccountToDelete,
  deps: Deps
) => {
  const { supabase } = deps;
  const removeEmail = deps.removeFromEmailList ?? removeFromEmailList;

  if (email) {
    await removeEmail(email);
  }

  await deleteUserAssets(supabase, userId);
  // scripts/suspend-site.js moves a suspended user's files here
  await deleteUserAssets(supabase, `suspended/${userId}`);
  await deleteDatabaseRows(supabase, userId);

  const { error } = await supabase.auth.admin.deleteUser(userId);
  if (error) {
    throw new Error(error.message || 'Failed to delete user account');
  }
};

const deleteUserAssets = async (
  supabase: SupabaseClient<Database>,
  folder: string
) => {
  // Uploads are stored flat in the user's folder. Always list from offset 0,
  // since each pass removes what the previous one listed.
  const limit = 1000;
  for (;;) {
    const { data, error } = await supabase.storage
      .from('user-assets')
      .list(folder, { limit });
    if (error) {
      throw new Error(error.message || 'Failed to list user assets');
    }
    // Folder entries have no id and can't be removed this way; skip them so a
    // stray folder can't keep this loop running forever.
    const files = (data ?? []).filter((file) => file.id);
    if (files.length === 0) {
      return;
    }
    const { error: removeError } = await supabase.storage
      .from('user-assets')
      .remove(files.map((file) => `${folder}/${file.name}`));
    if (removeError) {
      throw new Error(removeError.message || 'Failed to delete user assets');
    }
  }
};

// The base schema doesn't cascade these tables from auth.users, so delete
// them explicitly. users.subscription_id and subscriptions.user_id reference
// each other, so clear the user's pointer before deleting the subscription.
const deleteDatabaseRows = async (
  supabase: SupabaseClient<Database>,
  userId: string
) => {
  const steps = [
    () =>
      supabase.from('users').update({ subscription_id: null }).eq('id', userId),
    () => supabase.from('subscriptions').delete().eq('user_id', userId),
    () => supabase.from('sites').delete().eq('user_id', userId),
    () => supabase.from('notes').delete().eq('user_id', userId),
    () => supabase.from('users').delete().eq('id', userId),
  ];

  for (const step of steps) {
    const { error } = await step();
    if (error) {
      throw new Error(error.message || 'Failed to delete account data');
    }
  }
};
