import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './format';

let browserClient: SupabaseClient | null = null;

/** One client per browser tab; the signed-in session lives in localStorage. */
export function supabase() {
  if (!browserClient) browserClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return browserClient;
}

/** A sessionless client for server code that only reads public rows (metadata, OG images). */
export function publicServerClient() {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
