import type { NextApiRequest } from 'next';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { Database } from 'types/supabase';

type AuthResult =
  | { user: User; message: null }
  | { user: null; message: string };

/**
 * Validates the Supabase access token in the request's Authorization header
 * and returns the user it belongs to. API routes must take the user from here,
 * never from the request body.
 */
export default async function getAuthenticatedUser(
  req: NextApiRequest,
  supabase: SupabaseClient<Database>
): Promise<AuthResult> {
  const token = req.headers.authorization?.replace('Bearer ', '').trim();
  if (!token) {
    return { user: null, message: 'Not authenticated' };
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);

  if (error || !user) {
    return { user: null, message: error?.message ?? 'Unable to validate user' };
  }

  return { user, message: null };
}
