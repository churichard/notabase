import { NextApiRequest, NextApiResponse } from 'next';
import { buffer } from 'micro';
import Cors from 'micro-cors';
import type Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import { Database, SubscriptionStatus } from 'types/supabase';
import { BillingFrequency, getPlanIdByProductId } from 'constants/pricing';
import { capturePostHogServerEvent } from 'lib/server/posthog';
import { stripe } from 'lib/server/stripe';
import {
  getInvoiceSubscriptionId,
  getStripeId,
  getSubscriptionFields,
  getSubscriptionStatus,
} from 'lib/server/stripeSubscription';

const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  process.env.SUPABASE_SERVICE_KEY ?? ''
);

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET ?? '';

const cors = Cors({
  allowMethods: ['POST', 'HEAD'],
});

/**
 * Webhook payloads use the API version set on the endpoint in the Stripe
 * dashboard, which can be older than the SDK's. Only ids are read from them;
 * full objects are fetched again so their shape matches the SDK.
 */
const webhookHandler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).end('Method Not Allowed');
    return;
  }

  const buf = await buffer(req);
  const sig = req.headers['stripe-signature'] ?? '';

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(buf.toString(), sig, webhookSecret);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'There was a problem constructing the Stripe webhook event.';
    res.status(400).send(`Webhook Error: ${message}`);
    return;
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const userId = session.client_reference_id;
    const customerId = getStripeId(session.customer);

    if (!userId || !customerId) {
      res.status(500).send('Invalid user id or customer id');
      return;
    }

    if (session.mode === 'subscription') {
      const subscriptionId = getStripeId(session.subscription);

      if (!subscriptionId) {
        res.status(500).send('Invalid subscription id');
        return;
      }

      await handleSubscriptionCompleted(
        event,
        userId,
        customerId,
        subscriptionId
      );
    } else if (
      session.mode === 'payment' &&
      session.payment_status === 'paid'
    ) {
      const lineItemsResult = await stripe.checkout.sessions.listLineItems(
        session.id
      );
      await handlePaymentCompleted(
        event,
        userId,
        customerId,
        lineItemsResult.data
      );
    }
  } else if (
    event.type === 'invoice.paid' ||
    event.type === 'invoice.payment_failed'
  ) {
    const subscriptionId = getInvoiceSubscriptionId(event.data.object);

    // Invoices that aren't for a subscription have nothing to update.
    if (subscriptionId) {
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      await supabase
        .from('subscriptions')
        .update({ subscription_status: getSubscriptionStatus(subscription) })
        .eq('stripe_subscription_id', subscriptionId);
    }
  } else if (event.type === 'customer.subscription.updated') {
    const subscription = await stripe.subscriptions.retrieve(
      event.data.object.id
    );

    await supabase
      .from('subscriptions')
      .update(getSubscriptionFields(subscription))
      .eq('stripe_subscription_id', subscription.id);
  } else if (event.type === 'customer.subscription.deleted') {
    const subscriptionId = event.data.object.id;

    const { data } = await supabase
      .from('subscriptions')
      .update({ subscription_status: SubscriptionStatus.Inactive })
      .eq('stripe_subscription_id', subscriptionId)
      .select('user_id, plan_id, frequency')
      .maybeSingle();

    if (data?.user_id) {
      await capturePostHogServerEvent({
        event: 'Subscription Cancelled',
        distinctId: data.user_id,
        properties: { plan: data.plan_id, frequency: data.frequency },
        timestamp: new Date(event.created * 1000),
        dedupeKey: event.id,
      });
    }
  }

  res.json({ received: true });
};

// oxlint-disable-next-line typescript/no-explicit-any
export default cors(webhookHandler as any);

export const config = {
  api: {
    bodyParser: false,
  },
};

const handleSubscriptionCompleted = async (
  event: Stripe.Event,
  userId: string,
  customerId: string,
  subscriptionId: string
) => {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const subscriptionFields = getSubscriptionFields(subscription);

  // Create new subscription
  const { data: subscriptionData, error } = await supabase
    .from('subscriptions')
    .upsert(
      {
        user_id: userId,
        stripe_customer_id: customerId,
        stripe_subscription_id: subscriptionId,
        ...subscriptionFields,
      },
      { onConflict: 'user_id' }
    )
    .select('id')
    .single();

  if (error) {
    console.error(error);
    return;
  }

  // Add subscription id to user
  await supabase
    .from('users')
    .update({ subscription_id: subscriptionData.id })
    .eq('id', userId);

  await capturePostHogServerEvent({
    event: 'Subscription Started',
    distinctId: userId,
    properties: {
      plan: subscriptionFields.plan_id,
      frequency: subscriptionFields.frequency,
    },
    timestamp: new Date(event.created * 1000),
    dedupeKey: event.id,
  });
};

const handlePaymentCompleted = async (
  event: Stripe.Event,
  userId: string,
  customerId: string,
  lineItems: Stripe.LineItem[]
) => {
  for (const item of lineItems) {
    if (!item.price) {
      continue;
    }

    const planId = getPlanIdByProductId(getStripeId(item.price.product));
    const currentPeriodEnd = new Date();
    currentPeriodEnd.setFullYear(currentPeriodEnd.getFullYear() + 5);

    // Create new subscription
    const { data: subscriptionData, error } = await supabase
      .from('subscriptions')
      .upsert(
        {
          user_id: userId,
          stripe_customer_id: customerId,
          plan_id: planId,
          subscription_status: SubscriptionStatus.Active,
          frequency: BillingFrequency.OneTime,
          current_period_end: currentPeriodEnd.toISOString(),
          cancel_at_period_end: true,
        },
        { onConflict: 'user_id' }
      )
      .select()
      .single();

    if (error) {
      console.error(error);
      return;
    }

    // Add subscription id to user
    await supabase
      .from('users')
      .update({ subscription_id: subscriptionData?.id })
      .eq('id', userId);

    await capturePostHogServerEvent({
      event: 'Subscription Started',
      distinctId: userId,
      properties: { plan: planId, frequency: BillingFrequency.OneTime },
      timestamp: new Date(event.created * 1000),
      dedupeKey: event.id,
    });

    return;
  }
};
