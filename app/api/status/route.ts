import { NextRequest, NextResponse } from 'next/server';
import { userEmailFromReq, subStatus, findSubRow, rowIsActive } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store, no-cache, must-revalidate' };

export async function GET(req: NextRequest) {
  const url = new URL(req.url);

  // TEMP diagnostic (gated). Shows the actual email the main path uses and
  // exactly what /api/status returns for it.
  if (url.searchParams.get('diag') === 'gvdiag25') {
    const auth = req.headers.get('authorization') || '';
    const token = auth.replace(/^Bearer\s+/i, '').trim();
    const info: Record<string, unknown> = { hasToken: !!token, tokenLen: token.length };
    try {
      const email = await userEmailFromReq(req);
      info.emailFromReq = email;
      if (email) {
        const row = await findSubRow(email);
        info.rowFound = !!row;
        info.rowStatus = (row as { status?: string } | null)?.status ?? null;
        info.rowExpires = (row as { expires_at?: string } | null)?.expires_at ?? null;
        info.active = rowIsActive(row);
        info.subStatus = await subStatus(email);
      }
    } catch (e) {
      info.threw = String((e as Error)?.message || e);
    }
    return NextResponse.json(info, { headers: NO_STORE });
  }

  const email = await userEmailFromReq(req);
  if (!email) {
    return NextResponse.json({ active: false, error: 'Not signed in.' }, { status: 401, headers: NO_STORE });
  }
  const s = await subStatus(email);
  return NextResponse.json(s, { headers: NO_STORE });
}
