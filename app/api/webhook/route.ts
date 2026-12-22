import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Period end lives at the top level on classic subscriptions and on the
// item for newer API versions — accept either.
function periodEndISO(sub: any): string | null {
  const end = sub?.current_period_end || sub?.items?.data?.[0]?.current_period_end;
  return end ? new Date(end * 1000).toISOString() : null;
}

// Upsert into the live, email-keyed `subscriptions` table.
async function upsert(email: string | null | undefined, planType: string | null, sub: Stripe.Subscription) {
  const mail = (email || '').toLowerCase().trim();
  if (!mail) return;
  const status = sub.status === 'active' || sub.status === 'trialing' ? 'active' : sub.status;
  await getSupabaseAdmin().from('subscriptions').upsert(
    {
      email: mail,
      status,
      plan_type: planType || null,
      expires_at: periodEndISO(sub),
      stripe_customer_id: sub.customer ? String(sub.customer) : null,
      stripe_subscription_id: sub.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'email' }
  );
}

export async function POST(req: NextRequest) {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!); // lazy: only at request time
  const sig = req.headers.get('stripe-signature');
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig!, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (e: any) {
    return new NextResponse(`Webhook error: ${e.message}`, { status: 400 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const s = event.data.object as Stripe.Checkout.Session;
        if (s.subscription) {
          const sub = await stripe.subscriptions.retrieve(String(s.subscription));
          const email = s.customer_details?.email || s.customer_email || s.metadata?.email;
          const planType = s.metadata?.planId || sub.metadata?.planId || null;
          await upsert(email, planType, sub);
        }
        break;
      }
      case 'invoice.paid':
      case 'customer.subscription.updated': {
        const obj = event.data.object as any;
        const subId = obj.subscription || obj.id;
        if (subId) {
          const sub = await stripe.subscriptions.retrieve(String(subId));
          const email = sub.metadata?.email || (obj.customer_email as string | undefined);
          await upsert(email, sub.metadata?.planId || null, sub);
        }
        break;
      }
      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription;
        const email = (sub.metadata?.email || '').toLowerCase().trim();
        if (email) {
          await getSupabaseAdmin()
            .from('subscriptions')
            .update({ status: 'inactive', updated_at: new Date().toISOString() })
            .eq('email', email);
        }
        break;
      }
    }
  } catch (e: any) {
    return NextResponse.json({ received: true, handlerError: e?.message });
  }

  return NextResponse.json({ received: true });
}
