import type { NextApiRequest } from 'next';
import { createClient, type User } from '@supabase/supabase-js';
import { Database } from 'types/supabase';

const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  process.env.SUPABASE_SERVICE_KEY ?? ''
);

/**
 * Returns the user whose Supabase access token is in the request's
 * Authorization header, or null when the token is missing or invalid.
 */
export const getUserFromRequest = async (
  req: NextApiRequest
): Promise<User | null> => {
  const token = req.headers.authorization?.replace('Bearer ', '').trim();
  if (!token) {
    return null;
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);

  return error ? null : user;
};
