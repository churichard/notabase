import type { NextApiRequest, NextApiResponse } from 'next';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import { Database } from 'types/supabase';
import { PlanId } from 'constants/pricing';
import { getSafeRedirectUrl } from 'utils/url';
import getAuthenticatedUser from 'lib/server/getAuthenticatedUser';

const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  process.env.SUPABASE_SERVICE_KEY ?? ''
);

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? '', {
  apiVersion: '2020-08-27',
});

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

  const { priceId, isSubscription, redirectPath } = req.body;

  if (!priceId) {
    return res.status(400).json({ message: 'Invalid params' });
  }

  const { data } = await supabase
    .from('subscriptions')
    .select('stripe_customer_id')
    .eq('user_id', user.id)
    .maybeSingle();
  const stripeCustomerId = data?.stripe_customer_id;

  try {
    const baseUrl = process.env.BASE_URL ?? 'https://notabase.io';
    const planId = isSubscription ? PlanId.Pro : PlanId.Catalyst;
    const redirectUrl = getSafeRedirectUrl(baseUrl, redirectPath);
    const successUrl = new URL(redirectUrl);
    successUrl.hash = '';
    successUrl.searchParams.set('planId', planId);
    const session = await stripe.checkout.sessions.create({
      client_reference_id: user.id,
      ...(stripeCustomerId
        ? { customer: stripeCustomerId }
        : { customer_email: user.email }),
      payment_method_types: ['card'],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      mode: isSubscription ? 'subscription' : 'payment',
      // Appended by hand: searchParams would encode the braces, and Stripe
      // only fills in {CHECKOUT_SESSION_ID} when they're left as-is
      success_url: `${successUrl}&checkout_session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: redirectUrl.toString(),
      allow_promotion_codes: true,
    });
    res.json({ sessionId: session.id });
  } catch (e) {
    const message =
      e instanceof Error
        ? e.message
        : 'There was a problem creating the checkout session.';
    res.status(500).json({ message });
  }
}
