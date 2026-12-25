export type PlanId = 'weekly' | 'monthly' | 'quarter';

export interface PlanView {
  id: PlanId;
  name: string;
  price: string;        // normal price
  salePrice?: string;   // Christmas sale price (shown struck-through old + this)
  per: string;
  sub: string;
  ribbon?: string;
  alt?: boolean; // alternate ribbon style (dark)
}

// Display data used by the pricing page.
export const PLANS: PlanView[] = [
  { id: 'weekly',  name: 'Weekly',   price: '€2', salePrice: '€1', per: '/week',  sub: 'Billed weekly' },
  { id: 'monthly', name: 'Monthly',  price: '€5', salePrice: '€3', per: '/month', sub: 'Billed monthly', ribbon: 'POPULAR', alt: true },
  { id: 'quarter', name: '3 Months', price: '€8', salePrice: '€5', per: '/3 mo',  sub: '≈ €1.67/mo · save 37%', ribbon: 'BEST VALUE' },
];

// ---- Christmas sale window ----
// Active through the end of Dec 27, 2026 (Europe/Rome, UTC+1).
// 2026-12-28T00:00:00+01:00 === 2026-12-27T23:00:00Z. After that everything
// automatically reverts to normal prices — no manual change needed.
export const SALE_END_MS = Date.parse('2026-12-27T23:00:00Z');
export function isSaleActive(now: number = Date.now()): boolean {
  return now < SALE_END_MS;
}

// Server-side: map a plan to its Stripe recurring Price id (from env).
export const PRICE_ENV: Record<PlanId, string> = {
  weekly:  'STRIPE_PRICE_WEEKLY',
  monthly: 'STRIPE_PRICE_MONTHLY',
  quarter: 'STRIPE_PRICE_QUARTER',
};

// Sale Stripe Price ids (created for the Christmas event). Used only while the
// sale is active; afterwards checkout falls back to PRICE_ENV (full price).
// Filled in once the sale prices exist in Stripe.
export const SALE_PRICE_ID: Record<PlanId, string> = {
  weekly:  'price_1UqWIaAhCceiXThQD90kiavC', // €1 / week
  monthly: 'price_1UqWIfAhCceiXThQ1ehrvmF8', // €3 / month
  quarter: 'price_1UqWIlAhCceiXThQv2F4J1Al', // €5 / 3 months
};

// Access length per cycle (used if you grant time on your side too).
export const PERIOD_DAYS: Record<PlanId, number> = { weekly: 7, monthly: 30, quarter: 90 };
