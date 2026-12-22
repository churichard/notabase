const isDev = process.env.NODE_ENV === 'development';

const PRO_DEV_PRODUCT_ID = 'prod_JuH32Q7obJDLdu';
const PRO_MONTHLY_DEV_PRICE_ID = 'price_1JGSVLCXZdSttUYj13lhWEzJ';
const PRO_ANNUAL_DEV_PRICE_ID = 'price_1JGSVLCXZdSttUYj2LUZT3T5';

const PRO_PROD_PRODUCT_ID = 'prod_JuGvuo7cLr1UF7';
const PRO_MONTHLY_PROD_PRICE_ID = 'price_1MQy2MCXZdSttUYjUGfCB1Z4';
const PRO_ANNUAL_PROD_PRICE_ID = 'price_1MQy1xCXZdSttUYjLbsUOwPn';

export enum PlanId {
  Basic = 'basic',
  Pro = 'pro',
}

export enum BillingFrequency {
  Monthly = 'monthly',
  Annual = 'annual',
}

export enum Feature {
  NumOfNotes = 'num-of-notes',
  Publish = 'publish',
}

export type Price = {
  amount: number;
  frequency: BillingFrequency;
  priceId?: string;
};

type PlanPrices = {
  [BillingFrequency.Monthly]: Price;
  [BillingFrequency.Annual]: Price;
};

type PlanFeature = { name: Feature; amount: number };

export type Plan = {
  id: PlanId;
  name: string;
  productId: string | null;
  prices: PlanPrices;
  features: readonly PlanFeature[];
};

export const MAX_NUM_OF_BASIC_NOTES = 10;

const BASIC_FEATURES: PlanFeature[] = [
  { name: Feature.NumOfNotes, amount: MAX_NUM_OF_BASIC_NOTES },
  { name: Feature.Publish, amount: 0 },
];
const PRO_FEATURES: PlanFeature[] = [
  { name: Feature.NumOfNotes, amount: Number.POSITIVE_INFINITY },
  { name: Feature.Publish, amount: 1 },
];

export const PRICING_PLANS: Record<PlanId, Plan> = {
  [PlanId.Basic]: {
    id: PlanId.Basic,
    name: 'Basic',
    productId: null,
    prices: {
      [BillingFrequency.Monthly]: {
        frequency: BillingFrequency.Monthly,
        amount: 0,
      },
      [BillingFrequency.Annual]: {
        frequency: BillingFrequency.Annual,
        amount: 0,
      },
    },
    features: BASIC_FEATURES,
  },
  [PlanId.Pro]: {
    id: PlanId.Pro,
    name: 'Pro',
    productId: isDev ? PRO_DEV_PRODUCT_ID : PRO_PROD_PRODUCT_ID,
    prices: {
      [BillingFrequency.Monthly]: {
        frequency: BillingFrequency.Monthly,
        amount: 800,
        priceId: isDev ? PRO_MONTHLY_DEV_PRICE_ID : PRO_MONTHLY_PROD_PRICE_ID,
      },
      [BillingFrequency.Annual]: {
        frequency: BillingFrequency.Annual,
        amount: 8000,
        priceId: isDev ? PRO_ANNUAL_DEV_PRICE_ID : PRO_ANNUAL_PROD_PRICE_ID,
      },
    },
    features: PRO_FEATURES,
  },
} as const;

export const getPlanIdByProductId = (productId: string | null) => {
  for (const plan of Object.values(PRICING_PLANS)) {
    if (plan.productId === productId) {
      return plan.id;
    }
  }
  return PlanId.Basic;
};

export const getFrequencyByPriceId = (priceId: string): BillingFrequency => {
  for (const plan of Object.values(PRICING_PLANS)) {
    for (const price of Object.values(plan.prices)) {
      if (price.priceId === priceId) {
        return price.frequency;
      }
    }
  }
  return BillingFrequency.Monthly;
};

/** The plan and billing frequency a Stripe price id belongs to, if any */
export const getPriceDetails = (
  priceId: string
): { planId: PlanId; frequency: BillingFrequency } | null => {
  for (const plan of Object.values(PRICING_PLANS)) {
    for (const price of Object.values(plan.prices) as Price[]) {
      if (price.priceId === priceId) {
        return { planId: plan.id, frequency: price.frequency };
      }
    }
  }
  return null;
};
