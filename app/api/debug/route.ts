import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// TEMPORARY health check. Gated by ?key=gvdiag25. Returns NO user data:
// only whether required env vars are present (booleans) and whether the
// service-role DB read succeeds (ok / error message / row count number).
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  if (url.searchParams.get('key') !== 'gvdiag25') {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const out: Record<string, unknown> = {
    envPresent: {
      SUPABASE_URL: !!process.env.SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
      NEXT_PUBLIC_SUPABASE_URL: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    },
    // Reveal only the host, not any key, to catch a wrong-project URL.
    supabaseHost: (process.env.SUPABASE_URL || '').replace(/^https?:\/\//, '').split('.')[0] || null,
    serviceKeyLooksJWT: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').startsWith('eyJ'),
  };

  try {
    const { error, count } = await getSupabaseAdmin()
      .from('subscriptions')
      .select('email', { count: 'exact', head: true });
    out.dbRead = { ok: !error, error: error?.message ?? null, rowCount: count ?? null };
  } catch (e) {
    out.dbRead = { ok: false, threw: String((e as Error)?.message || e) };
  }

  return NextResponse.json(out);
}
