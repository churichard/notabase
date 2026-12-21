import type Stripe from 'stripe';
import {
  getInvoiceSubscriptionId,
  getSubscriptionFields,
} from 'lib/server/stripeSubscription';
import { BillingFrequency, PlanId, PRICING_PLANS } from 'constants/pricing';
import { SubscriptionStatus } from 'types/supabase';

const proPrices = PRICING_PLANS[PlanId.Pro].prices;
const periodEnd = 1_800_000_000;

const createSubscription = (
  overrides: Partial<Stripe.Subscription> = {}
): Stripe.Subscription =>
  ({
    id: 'sub_123',
    status: 'active',
    cancel_at_period_end: false,
    cancel_at: null,
    items: {
      data: [
        {
          current_period_end: periodEnd,
          price: {
            id: proPrices[BillingFrequency.Annual].priceId,
            product: PRICING_PLANS[PlanId.Pro].productId,
          },
        },
      ],
    },
    ...overrides,
  }) as unknown as Stripe.Subscription;

describe('getInvoiceSubscriptionId', () => {
  it('reads the subscription from current API versions', () => {
    const invoice = {
      parent: {
        type: 'subscription_details',
        subscription_details: { subscription: 'sub_new' },
      },
    } as unknown as Stripe.Invoice;

    expect(getInvoiceSubscriptionId(invoice)).toBe('sub_new');
  });

  it('reads the subscription from 2020 webhook payloads', () => {
    const invoice = { subscription: 'sub_old' } as unknown as Stripe.Invoice;

    expect(getInvoiceSubscriptionId(invoice)).toBe('sub_old');
  });

  it('returns null for invoices without a subscription', () => {
    const invoice = { parent: null } as unknown as Stripe.Invoice;

    expect(getInvoiceSubscriptionId(invoice)).toBeNull();
  });
});

describe('getSubscriptionFields', () => {
  it('maps an active subscription', () => {
    expect(getSubscriptionFields(createSubscription())).toEqual({
      plan_id: PlanId.Pro,
      subscription_status: SubscriptionStatus.Active,
      frequency: BillingFrequency.Annual,
      current_period_end: new Date(periodEnd * 1000).toISOString(),
      cancel_at_period_end: false,
    });
  });

  it('treats cancel_at at the period end as cancelling at period end', () => {
    const fields = getSubscriptionFields(
      createSubscription({ cancel_at: periodEnd })
    );

    expect(fields.cancel_at_period_end).toBe(true);
  });

  it('marks a past due subscription inactive', () => {
    const fields = getSubscriptionFields(
      createSubscription({ status: 'past_due' })
    );

    expect(fields.subscription_status).toBe(SubscriptionStatus.Inactive);
  });
});
