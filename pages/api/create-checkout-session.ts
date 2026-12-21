import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { Database } from 'types/supabase';
import { BillingFrequency, getPriceDetails, PlanId } from 'constants/pricing';
import { getSafeRedirectUrl } from 'utils/url';
import getAuthenticatedUser from 'lib/server/getAuthenticatedUser';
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

  const { user, message: authMessage } = await getAuthenticatedUser(
    req,
    supabase
  );
  if (!user) {
    res.status(401).json({ message: authMessage });
    return;
  }
  if (!user.email) {
    res.status(400).json({ message: 'Your account has no email address' });
    return;
  }

  const { priceId, redirectPath } = req.body ?? {};
  const priceDetails =
    typeof priceId === 'string' ? getPriceDetails(priceId) : null;
  if (!priceDetails || priceDetails.planId === PlanId.Basic) {
    res.status(400).json({ message: 'Invalid price' });
    return;
  }

  const { data } = await supabase
    .from('subscriptions')
    .select('stripe_customer_id')
    .eq('user_id', user.id)
    .maybeSingle();
  const stripeCustomerId = data?.stripe_customer_id;

  const isSubscription = priceDetails.frequency !== BillingFrequency.OneTime;

  try {
    const baseUrl = process.env.BASE_URL ?? 'https://notabase.io';
    const redirectUrl = getSafeRedirectUrl(baseUrl, redirectPath);
    const successUrl = new URL(redirectUrl);
    successUrl.hash = '';
    successUrl.searchParams.set('planId', priceDetails.planId);
    const session = await stripe.checkout.sessions.create({
      client_reference_id: user.id,
      ...(stripeCustomerId
        ? { customer: stripeCustomerId }
        : { customer_email: user.email }),
      // One-time payments only get a customer when asked for one, and the
      // webhook needs it to record the purchase.
      ...(!isSubscription && !stripeCustomerId
        ? { customer_creation: 'always' as const }
        : {}),
      // Cards only, as before. Delayed methods such as bank debits would
      // finish after checkout, which the webhook doesn't handle.
      allowed_payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: isSubscription ? 'subscription' : 'payment',
      // Appended by hand: searchParams would encode the braces, and Stripe
      // only fills in {CHECKOUT_SESSION_ID} when they're left as-is
      success_url: `${successUrl}&checkout_session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: redirectUrl.toString(),
      allow_promotion_codes: true,
    });

    if (!session.url) {
      res.status(500).json({ message: 'Stripe did not return a checkout URL' });
      return;
    }

    res.json({ url: session.url });
  } catch (e) {
    const message =
      e instanceof Error
        ? e.message
        : 'There was a problem creating the checkout session.';
    res.status(500).json({ message });
  }
}
