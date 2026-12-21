import type Stripe from 'stripe';
import { SubscriptionStatus } from 'types/supabase';
import { getFrequencyByPriceId, getPlanIdByProductId } from 'constants/pricing';

export const getStripeId = (
  value: string | { id: string } | null | undefined
): string | null => (typeof value === 'string' ? value : (value?.id ?? null));

/**
 * Newer API versions keep an invoice's subscription under
 * parent.subscription_details; older ones put it on invoice.subscription.
 */
export const getInvoiceSubscriptionId = (invoice: Stripe.Invoice) => {
  const legacyInvoice = invoice as Stripe.Invoice & {
    subscription?: string | { id: string } | null;
  };
  return (
    getStripeId(invoice.parent?.subscription_details?.subscription) ??
    getStripeId(legacyInvoice.subscription)
  );
};

export const getSubscriptionStatus = (subscription: Stripe.Subscription) =>
  subscription.status === 'active'
    ? SubscriptionStatus.Active
    : SubscriptionStatus.Inactive;

export const getSubscriptionFields = (subscription: Stripe.Subscription) => {
  const item = subscription.items.data[0];
  const currentPeriodEnd = item.current_period_end;

  // The billing portal can schedule a cancellation with cancel_at instead of
  // cancel_at_period_end.
  const cancelAtPeriodEnd =
    subscription.cancel_at_period_end ||
    (subscription.cancel_at !== null &&
      subscription.cancel_at <= currentPeriodEnd);

  return {
    plan_id: getPlanIdByProductId(getStripeId(item.price.product)),
    subscription_status: getSubscriptionStatus(subscription),
    frequency: getFrequencyByPriceId(item.price.id),
    current_period_end: new Date(currentPeriodEnd * 1000).toISOString(),
    cancel_at_period_end: cancelAtPeriodEnd,
  };
};
