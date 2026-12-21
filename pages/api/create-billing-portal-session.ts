import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { Database } from 'types/supabase';
import { getUserFromRequest } from 'lib/server/auth';
import { getSafeRedirectPath } from 'lib/server/redirectPath';
import { stripe } from 'lib/server/stripe';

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

  const user = await getUserFromRequest(req);
  if (!user) {
    res.status(401).json({ message: 'Not authenticated' });
    return;
  }

  const { data } = await supabase
    .from('subscriptions')
    .select('stripe_customer_id')
    .eq('user_id', user.id)
    .maybeSingle();
  const stripeCustomerId = data?.stripe_customer_id;

  if (!stripeCustomerId) {
    res.status(404).json({ message: 'No billing account was found' });
    return;
  }

  try {
    const baseUrl = process.env.BASE_URL ?? 'https://notabase.io';
    const session = await stripe.billingPortal.sessions.create({
      customer: stripeCustomerId,
      return_url: `${baseUrl}${getSafeRedirectPath(req.body?.redirectPath)}`,
    });
    res.json({ sessionUrl: session.url });
  } catch (e) {
    const message =
      e instanceof Error
        ? e.message
        : 'There was a problem creating the billing portal session.';
    res.status(500).json({ message });
  }
}
