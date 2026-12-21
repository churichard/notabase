import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { Database } from 'types/supabase';
import { addToEmailList } from 'lib/server/emailList';
import getAuthenticatedUser from 'lib/server/getAuthenticatedUser';

const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  process.env.SUPABASE_SERVICE_KEY ?? ''
);

// Only addresses confirmed this recently are added, so existing users aren't
// re-subscribed when they sign in on a new device.
const RECENT_CONFIRMATION_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Adds the signed-in user's email to the mailing list after they confirm it.
 * The address comes from the verified session, never from the request body.
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).end('Method Not Allowed');
    return;
  }

  const { user, message: authMessage } = await getAuthenticatedUser(
    req,
    supabase
  );
  if (!user) {
    res.status(401).json({ message: authMessage });
    return;
  }

  if (!user.email || !user.email_confirmed_at) {
    res.status(403).json({ message: 'Email address is not confirmed' });
    return;
  }

  const confirmedAt = Date.parse(user.email_confirmed_at);
  if (Date.now() - confirmedAt > RECENT_CONFIRMATION_MS) {
    res.status(204).end();
    return;
  }

  try {
    await addToEmailList(user.email);
    res.status(204).end();
  } catch (e) {
    const message =
      e instanceof Error
        ? e.message
        : 'There was a problem updating the email list.';
    res.status(500).json({ message });
  }
}
