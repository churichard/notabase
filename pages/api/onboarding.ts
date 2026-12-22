import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { createOnboardingNotes } from 'constants/onboardingNotes';
import getAuthenticatedUser from 'lib/server/getAuthenticatedUser';
import { Database } from 'types/supabase';

const UNIQUE_VIOLATION = '23505';

const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  process.env.SUPABASE_SERVICE_KEY ?? ''
);

/**
 * Creates the signed-in user's starter notes the first time it's called.
 *
 * The notes are inserted before the user is marked as onboarded, so a request
 * that fails partway can be retried. A retry never adds to existing notes.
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

  const { data: userData, error: userError } = await supabase
    .from('users')
    .select('onboarded_at')
    .eq('id', user.id)
    .single();
  if (userError) {
    res.status(500).json({ message: userError.message });
    return;
  }
  if (userData.onboarded_at) {
    res.status(204).end();
    return;
  }

  const { data: existingNotes, error: notesError } = await supabase
    .from('notes')
    .select('id')
    .eq('user_id', user.id)
    .limit(1);
  if (notesError) {
    res.status(500).json({ message: notesError.message });
    return;
  }

  if (existingNotes.length === 0) {
    // One statement, so either every note is created or none are
    const { error: insertError } = await supabase
      .from('notes')
      .insert(
        createOnboardingNotes().map((note) => ({ ...note, user_id: user.id }))
      );
    // Titles are unique per user, so a conflict means that another request,
    // such as one from a second tab, has just created the notes
    if (insertError && insertError.code !== UNIQUE_VIOLATION) {
      res.status(500).json({ message: insertError.message });
      return;
    }
  }

  const { error: updateError } = await supabase
    .from('users')
    .update({ onboarded_at: new Date().toISOString() })
    .eq('id', user.id);
  if (updateError) {
    res.status(500).json({ message: updateError.message });
    return;
  }

  res.status(204).end();
}
