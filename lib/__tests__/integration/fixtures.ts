import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

export const PASSWORD = 'password123';

export const USERS = {
  alice: { id: '11111111-1111-4111-8111-111111111111', email: 'alice@example.test' },
  bob: { id: '22222222-2222-4222-8222-222222222222', email: 'bob@example.test' },
  carol: { id: '33333333-3333-4333-8333-333333333333', email: 'carol@example.test' },
} as const;

export type SeedUser = (typeof USERS)[keyof typeof USERS];

const url = () => process.env.EXPO_PUBLIC_SUPABASE_URL!;
const anonKey = () => process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

const isolatedOptions = { auth: { persistSession: false, autoRefreshToken: false } };

/** Signs the app's real `supabase` singleton in, which is the client `lib/trackingService.ts` uses. */
export async function signInApp(user: SeedUser): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: PASSWORD,
  });
  if (error) throw error;
}

export async function signedInClient(user: SeedUser): Promise<SupabaseClient> {
  const client = createClient(url(), anonKey(), isolatedOptions);
  const { error } = await client.auth.signInWithPassword({ email: user.email, password: PASSWORD });
  if (error) throw error;
  return client;
}

export const anonymousClient = (): SupabaseClient =>
  createClient(url(), anonKey(), isolatedOptions);

/** Bypasses RLS: for arranging and verifying state, never for the code under test. */
export const adminClient = (): SupabaseClient =>
  createClient(url(), process.env.SUPABASE_TEST_SERVICE_ROLE_KEY!, isolatedOptions);

export async function removeRows(table: string, ids: string[]): Promise<void> {
  const { error } = await adminClient().from(table).delete().in('id', ids);
  if (error) throw error;
}
