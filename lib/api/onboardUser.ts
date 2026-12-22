import supabase from 'lib/supabase';
import getAuthHeaders from 'lib/api/getAuthHeaders';
import { capturePostHogException } from 'utils/posthog';

/**
 * Creates the user's starter notes if they haven't been given any yet, and
 * returns whether the user's notes may have changed. A failure doesn't stop the
 * app from loading, and it is retried the next time the app is opened.
 */
export default async function onboardUser(userId: string): Promise<boolean> {
  const { data } = await supabase
    .from('users')
    .select('onboarded_at')
    .eq('id', userId)
    .single();
  if (!data || data.onboarded_at) {
    return false;
  }

  try {
    const authHeaders = await getAuthHeaders();
    if (!authHeaders) {
      return false;
    }
    const res = await fetch('/api/onboarding/', {
      method: 'POST',
      headers: authHeaders,
    });
    if (!res.ok) {
      throw new Error(`Failed to create starter notes (${res.status})`);
    }
    return true;
  } catch (error) {
    capturePostHogException(error);
    return false;
  }
}
