import { NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';

// Verify the caller from their Supabase access token (Authorization: Bearer ...)
// and return their lowercased email, or null if not signed in.
export async function userEmailFromReq(req: NextRequest): Promise<string | null> {
  const auth = req.headers.get('authorization') || '';
  const token = auth.replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { persistSession: false },
      // Never let Next.js cache the token->user lookup (would be stale/wrong).
      global: { fetch: (input, init) => fetch(input as RequestInfo, { ...(init || {}), cache: 'no-store' }) },
    }
  );
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user?.email) return null;
  return data.user.email.toLowerCase().trim();
}

export interface SubStatus { active: boolean; expiresAt: string | null; planType: string | null }

// Find the subscription row for an email (service role, bypasses RLS).
// Match is case-insensitive and whitespace-tolerant, so a grant stored as
// "Him@Gmail.com" / "him@gmail.com " still resolves for the signed-in user.
// Returns the full row (with its real stored `email`) or null.
export async function findSubRow(email: string): Promise<any | null> {
  const norm = (email || '').toLowerCase().trim();
  if (!norm) return null;
  const admin = getSupabaseAdmin();
  // Only columns that are guaranteed to exist. Selecting a non-existent
  // column (e.g. device_uid) makes the WHOLE query error and return null,
  // which silently locks everyone out.
  const cols = 'email,status,plan_type,expires_at';

  // Fast path: exact match on the normalized email.
  const exact = await admin.from('subscriptions').select(cols).eq('email', norm).limit(1);
  if (exact.data && exact.data.length) return exact.data[0];

  // Fallback for any legacy row stored with different case/whitespace.
  const ci = await admin.from('subscriptions').select(cols).ilike('email', norm).limit(50);
  return (ci.data || []).find((r: { email?: string }) => (r.email || '').toLowerCase().trim() === norm) || null;
}

// Fetch a row's device_uid separately so a missing column can't break the
// main lookup. Returns null if the column doesn't exist or the row is absent.
export async function getDeviceUid(email: string): Promise<string | null> {
  const norm = (email || '').toLowerCase().trim();
  if (!norm) return null;
  try {
    const { data, error } = await getSupabaseAdmin()
      .from('subscriptions')
      .select('device_uid')
      .eq('email', norm)
      .limit(1);
    if (error) return null;
    return (data?.[0] as { device_uid?: string } | undefined)?.device_uid ?? null;
  } catch {
    return null;
  }
}

export function rowIsActive(row: any): boolean {
  if (!row) return false;
  const status = (row.status || '').toString().toLowerCase().trim();
  const notExpired = !row.expires_at || new Date(row.expires_at).getTime() > Date.now();
  return status === 'active' && notExpired;
}

export async function subStatus(email: string): Promise<SubStatus> {
  const row = await findSubRow(email);
  if (!row) return { active: false, expiresAt: null, planType: null };
  return {
    active: rowIsActive(row),
    expiresAt: row.expires_at ?? null,
    planType: row.plan_type ?? null,
  };
}
