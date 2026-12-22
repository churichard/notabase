import supabase from 'lib/supabase';
import getAuthHeaders from 'lib/api/getAuthHeaders';
import { capturePostHogException } from 'utils/posthog';

const pendingCalls = new Map<string, Promise<boolean>>();

/**
 * Creates the user's starter notes if they haven't been given any yet, and
 * returns whether the user's notes may have changed. A failure doesn't stop the
 * app from loading, and it is retried the next time the app is opened.
 *
 * Overlapping calls for a user share one result. Otherwise, a caller that
 * loaded the notes just before they were created could find the user already
 * onboarded and not know to load them again.
 */
export default function onboardUser(userId: string): Promise<boolean> {
  const pendingCall = pendingCalls.get(userId);
  if (pendingCall) {
    return pendingCall;
  }
  const call = createNotesIfNeeded(userId).finally(() =>
    pendingCalls.delete(userId)
  );
  pendingCalls.set(userId, call);
  return call;
}

const createNotesIfNeeded = async (userId: string): Promise<boolean> => {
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
};
