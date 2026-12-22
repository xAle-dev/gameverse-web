import { NextRequest, NextResponse } from 'next/server';
import { userEmailFromReq, subStatus } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store, no-cache, must-revalidate' };

export async function GET(req: NextRequest) {
  const email = await userEmailFromReq(req);
  if (!email) {
    return NextResponse.json({ active: false, error: 'Not signed in.' }, { status: 401, headers: NO_STORE });
  }
  const s = await subStatus(email);
  return NextResponse.json(s, { headers: NO_STORE });
}
