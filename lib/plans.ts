export type PlanId = 'weekly' | 'monthly' | 'quarter';

export interface PlanView {
  id: PlanId;
  name: string;
  price: string;
  per: string;
  sub: string;
  ribbon?: string;
  alt?: boolean; // alternate ribbon style (dark)
}

// Display data used by the pricing page.
export const PLANS: PlanView[] = [
  { id: 'weekly',  name: 'Weekly',   price: '€2', per: '/week',  sub: 'Billed weekly' },
  { id: 'monthly', name: 'Monthly',  price: '€5', per: '/month', sub: 'Billed monthly', ribbon: 'POPULAR', alt: true },
  { id: 'quarter', name: '3 Months', price: '€8', per: '/3 mo',  sub: '≈ €2.67/mo · save 47%', ribbon: 'BEST VALUE' },
];

// Server-side: map a plan to its Stripe recurring Price id (from env).
export const PRICE_ENV: Record<PlanId, string> = {
  weekly:  'STRIPE_PRICE_WEEKLY',
  monthly: 'STRIPE_PRICE_MONTHLY',
  quarter: 'STRIPE_PRICE_QUARTER',
};

// Access length per cycle (used if you grant time on your side too).
export const PERIOD_DAYS: Record<PlanId, number> = { weekly: 7, monthly: 30, quarter: 90 };
