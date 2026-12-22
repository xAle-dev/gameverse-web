import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Admin grant endpoint. Writes through the site's own service-role connection,
// so a grant always lands in the project the site actually reads.
// Protect the key — anyone with it can grant subscriptions.
const ADMIN_KEY = process.env.ADMIN_KEY || 'gv_adm_k7Qp2ZxR9mWvN4';

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  if (url.searchParams.get('key') !== ADMIN_KEY) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const email = (url.searchParams.get('email') || '').toLowerCase().trim();
  if (!email || !email.includes('@')) {
    return NextResponse.json({ error: 'bad_email', hint: 'pass ?email=someone@gmail.com' }, { status: 400 });
  }

  // ?days=7 (default 30). ?revoke=1 to end a sub instead of granting.
  const revoke = url.searchParams.get('revoke') === '1';
  const days = Math.max(1, Math.min(3650, parseInt(url.searchParams.get('days') || '30', 10) || 30));
  const plan = url.searchParams.get('plan') || 'manual';
  const expires = revoke
    ? new Date(Date.now() - 60_000).toISOString()
    : new Date(Date.now() + days * 86_400_000).toISOString();

  const admin = getSupabaseAdmin();

  const wrote = await admin
    .from('subscriptions')
    .upsert(
      {
        email,
        status: revoke ? 'inactive' : 'active',
        plan_type: plan,
        expires_at: expires,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'email' }
    )
    .select('email,status,expires_at')
    .single();

  // Independent fresh read — exactly how the live site looks the row up.
  // If the write "succeeds" but this comes back empty, something on the
  // table is deleting/overriding the row right after insert.
  const fresh = await admin
    .from('subscriptions')
    .select('email,status,expires_at')
    .eq('email', email)
    .limit(1);

  return NextResponse.json({
    ok: !wrote.error,
    action: revoke ? 'revoked' : 'granted',
    wrote: wrote.data ?? null,
    writeError: wrote.error?.message ?? null,
    freshReadFound: !!(fresh.data && fresh.data.length),
    freshRow: fresh.data?.[0] ?? null,
    freshReadError: fresh.error?.message ?? null,
  });
}
