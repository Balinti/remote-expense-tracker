import { createClient } from '@supabase/supabase-js';

// Hardcoded shared Supabase instance for Google OAuth
const SHARED_SUPABASE_URL = 'https://api.srv936332.hstgr.cloud';
const SHARED_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlhdCI6MTczNjAyNTkyNCwiZXhwIjoxODkzNzA1OTI0fQ.VcT6ar-PPHQrSy_J4WOG0zUhNMgLpXaXOJJJtTfvQK0';
export const APP_SLUG = 'remote-expense-tracker';

// Create shared Supabase client for auth
export const sharedSupabase = createClient(SHARED_SUPABASE_URL, SHARED_SUPABASE_ANON_KEY);

// Track user login in user_tracking table
export async function trackUserLogin(userId: string, email: string) {
  const now = new Date().toISOString();

  // Try to update existing record first
  const { data: existing, error: selectError } = await sharedSupabase
    .from('user_tracking')
    .select('login_cnt')
    .eq('user_id', userId)
    .eq('app', APP_SLUG)
    .single();

  if (selectError && selectError.code !== 'PGRST116') {
    console.error('Error checking user tracking:', selectError);
    return;
  }

  if (existing) {
    // Update existing record
    const { error: updateError } = await sharedSupabase
      .from('user_tracking')
      .update({
        login_cnt: (existing.login_cnt || 0) + 1,
        last_login_ts: now,
      })
      .eq('user_id', userId)
      .eq('app', APP_SLUG);

    if (updateError) {
      console.error('Error updating user tracking:', updateError);
    }
  } else {
    // Insert new record
    const { error: insertError } = await sharedSupabase
      .from('user_tracking')
      .insert({
        user_id: userId,
        app: APP_SLUG,
        email,
        login_cnt: 1,
        last_login_ts: now,
      });

    if (insertError) {
      console.error('Error inserting user tracking:', insertError);
    }
  }
}

// Get current user session
export async function getCurrentUser() {
  const { data: { user } } = await sharedSupabase.auth.getUser();
  return user;
}

// Sign in with Google OAuth
export async function signInWithGoogle() {
  const { data, error } = await sharedSupabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : undefined,
    },
  });

  if (error) throw error;
  return data;
}

// Sign out
export async function signOut() {
  const { error } = await sharedSupabase.auth.signOut();
  if (error) throw error;
}

// Get access token
export async function getAccessToken(): Promise<string | null> {
  const { data: { session } } = await sharedSupabase.auth.getSession();
  return session?.access_token || null;
}
