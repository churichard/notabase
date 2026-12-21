import supabase from 'lib/supabase';

/**
 * Returns an Authorization header carrying the current Supabase access token,
 * for calls to our own API routes. Returns null if there is no valid session.
 */
export default async function getAuthHeaders(): Promise<{
  Authorization: string;
} | null> {
  const { data, error } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (error || !token) {
    return null;
  }
  return { Authorization: `Bearer ${token}` };
}
