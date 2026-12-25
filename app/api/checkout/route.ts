import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { PRICE_ENV, PlanId, SALE_PRICE_ID, isSaleActive } from '@/lib/plans';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!); // lazy: only at request time
    const { planId, email, userId } = await req.json();
    if (!planId) {
      return NextResponse.json({ error: 'Missing plan.' }, { status: 400 });
    }
    if (!email) {
      return NextResponse.json({ error: 'Please sign in first.' }, { status: 400 });
    }
    const envKey = PRICE_ENV[planId as PlanId];
    const fullPrice = envKey ? process.env[envKey] : undefined;
    // During the Christmas sale window, charge the discounted price; after it
    // ends, automatically fall back to the normal full price.
    const salePrice = SALE_PRICE_ID[planId as PlanId];
    const price = isSaleActive() && salePrice ? salePrice : fullPrice;
    if (!price) {
      return NextResponse.json({ error: 'Unknown plan.' }, { status: 400 });
    }
    const base = process.env.NEXT_PUBLIC_SITE_URL!;
    // Access is keyed by the signed-in email — carry it through so the
    // webhook can mark the right account active.
    const meta = { planId, email: String(email), userId: userId || '' };

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price, quantity: 1 }],
      customer_email: String(email),
      metadata: meta,
      subscription_data: { metadata: meta },
      allow_promotion_codes: true,
      success_url: `${base}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/`,
    });

    return NextResponse.json({ url: session.url });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Checkout failed.' }, { status: 500 });
  }
}
