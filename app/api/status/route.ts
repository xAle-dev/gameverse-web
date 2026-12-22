import { NextRequest, NextResponse } from 'next/server';
import { userEmailFromReq, subStatus } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const email = await userEmailFromReq(req);
  if (!email) return NextResponse.json({ active: false, error: 'Not signed in.' }, { status: 401 });
  const s = await subStatus(email);
  return NextResponse.json(s);
}
