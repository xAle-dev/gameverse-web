import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Lazy singleton so the build does NOT need the service-role key.
// It's only created the first time the webhook actually runs.
let _admin: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (!_admin) {
    _admin = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false } }
    );
  }
  return _admin;
}
