import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Lazy singleton so the build does NOT need the service-role key.
// It's only created the first time the webhook actually runs.
let _admin: SupabaseClient | null = null;

// Force every request through an uncached fetch. In the Next.js App Router the
// global fetch caches GET responses, so supabase-js reads (SELECT -> GET) were
// returning STALE/empty cached data (a just-granted row looked absent). This
// makes all reads hit the database live.
const noStoreFetch: typeof fetch = (input, init) =>
  fetch(input as RequestInfo, { ...(init || {}), cache: 'no-store' });

export function getSupabaseAdmin(): SupabaseClient {
  if (!_admin) {
    _admin = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false }, global: { fetch: noStoreFetch } }
    );
  }
  return _admin;
}
