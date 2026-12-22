import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { userEmailFromReq, subStatus, findSubRow, rowIsActive } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const url = new URL(req.url);

  // TEMP diagnostic (gated). Returns NO raw email — only booleans + error text.
  if (url.searchParams.get('diag') === 'gvdiag25') {
    const auth = req.headers.get('authorization') || '';
    const token = auth.replace(/^Bearer\s+/i, '').trim();
    const info: Record<string, unknown> = { hasToken: !!token, tokenLen: token.length };
    try {
      const sb = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        { auth: { persistSession: false } }
      );
      const { data, error } = await sb.auth.getUser(token);
      info.getUserError = error?.message ?? null;
      info.hasEmail = !!data?.user?.email;
      if (data?.user?.email) {
        const tokenNorm = data.user.email.toLowerCase().trim();
        info.tokenEmail = tokenNorm; // the signed-in user's own email only
        const admin = getSupabaseAdmin();
        const localPart = tokenNorm.split('@')[0];
        const exact = await admin.from('subscriptions').select('email', { count: 'exact', head: true }).eq('email', tokenNorm);
        info.exactEqCount = exact.count ?? null;
        const ilk = await admin.from('subscriptions').select('email', { count: 'exact', head: true }).ilike('email', `%${localPart}%`);
        info.localPartMatchCount = ilk.count ?? null;
        const row = await findSubRow(data.user.email);
        info.rowFound = !!row;
        info.active = rowIsActive(row);
        info.status = row?.status ?? null;
      }
    } catch (e) {
      info.threw = String((e as Error)?.message || e);
    }
    return NextResponse.json(info);
  }

  const email = await userEmailFromReq(req);
  if (!email) return NextResponse.json({ active: false, error: 'Not signed in.' }, { status: 401 });
  const s = await subStatus(email);
  return NextResponse.json(s);
}
