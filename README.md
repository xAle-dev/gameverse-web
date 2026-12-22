# Game Verse — web checkout (Vercel)

Hosted subscription checkout the app redirects to. Change pricing/UI here and
`vercel --prod` (or push to main) — no app rebuild.

## Flow
1. App opens `https://YOUR-SITE/?uid=<playerUID>`.
2. Player picks Weekly €2 / Monthly €5 / 3 Months €8 and taps Subscribe.
3. `/api/checkout` creates a Stripe **subscription** Checkout Session → redirects to Stripe.
4. Stripe calls `/api/webhook` → upserts the player's row in Supabase `subscriptions`
   with `expires_at = current_period_end`. Renewals (`invoice.paid`) keep extending it.
5. The app / Flux reads `subscriptions` to unlock and to show the countdown timer.

## Deploy
1. `npm install`
2. Push to GitHub, import into Vercel.
3. In Stripe → Products, create **3 recurring Prices in EUR**: €2/week, €5/month, €8/every 3 months. Copy the `price_...` ids.
4. Set Vercel env vars (from `.env.example`): Stripe keys, the 3 price ids, `NEXT_PUBLIC_SITE_URL`, Supabase url + **service role** key.
5. Stripe → Developers → Webhooks → add endpoint `https://YOUR-SITE/api/webhook`,
   events: `checkout.session.completed`, `invoice.paid`, `customer.subscription.updated`, `customer.subscription.deleted`. Put the signing secret in `STRIPE_WEBHOOK_SECRET`.

## Supabase table
```sql
create table if not exists subscriptions (
  uid text primary key,
  tier text default 'paid',
  status text,
  plan text,
  stripe_customer text,
  stripe_subscription text,
  expires_at timestamptz,
  updated_at timestamptz default now()
);
-- grant existing one-time payers 6 months (run once, adjust the WHERE to your data):
-- insert ... or update subscriptions set expires_at = now() + interval '6 months', tier='paid', status='active' where uid in (<old payers>);
```

## Email sign-in (Supabase Auth)
The site signs users in with a **magic link** (no password). In Supabase:
1. Authentication → Providers → **Email**: enabled (default).
2. Authentication → URL Configuration → **Site URL** = your Vercel URL, and add it to
   **Redirect URLs** (plus `http://localhost:3000` for local dev). The code redirects to
   `window.location.origin`, so that origin must be allow-listed or the link won't return.
3. Client env: `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable).

Flow: sign in with email → enter Blockman GO UID → pick plan → Stripe subscription →
webhook writes `subscriptions` (uid, email, user_id, expires_at). The `subscriptions`
table is already created in the Game Verse project (RLS on; the webhook's service-role
key bypasses RLS). Point your in-game check / `check-subscription` function at
`subscriptions` by `uid`.

## Notes
- `GV_SECRET` is unchanged — the Flux-side code check still works; this only changes billing.
- Lifetime is removed; all plans auto-renew.
- The in-game countdown reads `expires_at` from `subscriptions`.
