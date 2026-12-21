import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { BillingFrequency } from 'constants/pricing';
import { deleteAccountData } from 'lib/server/deleteAccountData';
import { Database, SubscriptionStatus } from 'types/supabase';

const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  process.env.SUPABASE_SERVICE_KEY ?? ''
);

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).end('Method Not Allowed');
    return;
  }

  const token = req.headers.authorization?.replace('Bearer ', '').trim();
  if (!token) {
    res.status(401).json({ message: 'Not authenticated' });
    return;
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(token);

  if (authError || !user) {
    res
      .status(401)
      .json({ message: authError?.message ?? 'Unable to validate user' });
    return;
  }

  const { data: subscription, error: subscriptionError } = await supabase
    .from('subscriptions')
    .select('id, subscription_status, cancel_at_period_end, frequency')
    .eq('user_id', user.id)
    .maybeSingle();

  if (subscriptionError) {
    res
      .status(500)
      .json({ message: subscriptionError.message ?? 'Failed to load billing' });
    return;
  }

  const hasActiveSubscription =
    subscription &&
    subscription.subscription_status === SubscriptionStatus.Active &&
    subscription.frequency !== BillingFrequency.OneTime &&
    !subscription.cancel_at_period_end;

  if (hasActiveSubscription) {
    res.status(400).json({
      message: 'Cancel your subscription before deleting your account.',
    });
    return;
  }

  try {
    await deleteAccountData(
      { userId: user.id, email: user.email },
      { supabase }
    );
  } catch (e) {
    console.error(e);
    res.status(500).json({
      message:
        e instanceof Error && e.message
          ? e.message
          : 'Failed to delete account. Please retry.',
    });
    return;
  }

  res.status(200).json({ message: 'Account deleted' });
}
