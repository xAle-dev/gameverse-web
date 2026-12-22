import { NextRequest, NextResponse } from 'next/server';
import { userEmailFromReq, findSubRow, rowIsActive, getDeviceUid } from '@/lib/auth';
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

  // One device per subscription (best-effort). Looked up separately so a
  // missing device_uid column can never block an active subscriber's code.
  try {
    const existingUid = await getDeviceUid(email);
    if (existingUid && existingUid !== parsed.uid) {
      return NextResponse.json({ error: 'locked' }, { status: 409 });
    }
    if (!existingUid) {
      await admin
        .from('subscriptions')
        .update({ device_uid: parsed.uid, updated_at: new Date().toISOString() })
        .eq('email', row.email);
    }
  } catch { /* device_uid column may be absent; skip the device lock */ }

  const code = gvMakeCode(parsed.uid, parsed.nonce);
  return NextResponse.json({ code });
}
