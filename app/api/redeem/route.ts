import { NextRequest, NextResponse } from 'next/server';
import { userEmailFromReq, findSubRow, rowIsActive } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import { gvMakeCode, parseChallenge } from '@/lib/gv';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const email = await userEmailFromReq(req);
  if (!email) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const { challenge } = await req.json().catch(() => ({ challenge: '' }));
  const parsed = parseChallenge(challenge || '');
  if (!parsed) {
    return NextResponse.json(
      { error: 'That doesn’t look right. In the game, open Flux → Unlock and copy the GV-… code, then paste it here.' },
      { status: 400 }
    );
  }

  const admin = getSupabaseAdmin();
  const row = await findSubRow(email);
  if (!rowIsActive(row)) return NextResponse.json({ error: 'no_sub' }, { status: 403 });

  // One device per subscription. Bind on first redeem; reject any other device.
  if (row.device_uid && row.device_uid !== parsed.uid) {
    return NextResponse.json({ error: 'locked' }, { status: 409 });
  }
  if (!row.device_uid) {
    await admin
      .from('subscriptions')
      .update({ device_uid: parsed.uid, updated_at: new Date().toISOString() })
      .eq('email', row.email); // use the row's real stored email
  }

  const code = gvMakeCode(parsed.uid, parsed.nonce);
  return NextResponse.json({ code });
}
