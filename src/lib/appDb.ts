import { createClient } from '@supabase/supabase-js';

// App-specific database (uses env vars)
const appDbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const appDbServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

// Server-side client with service role (bypasses RLS)
export const appDbAdmin = appDbServiceKey && appDbUrl
  ? createClient(appDbUrl, appDbServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
  : null;

// Types for app database tables
export interface Profile {
  id: string;
  owner_id: string;
  email?: string;
  created_at: string;
  updated_at: string;
}

export interface Source {
  id: string;
  owner_id: string;
  type: 'wallet' | 'platform';
  name: string;
  created_at: string;
}

export interface WalletTransaction {
  id: string;
  owner_id: string;
  source_id?: string;
  occurred_at: string;
  currency: string;
  amount: number;
  description?: string;
  external_ref?: string;
  raw?: Record<string, unknown>;
}

export interface PlatformEvent {
  id: string;
  owner_id: string;
  source_id?: string;
  occurred_at: string;
  event_type: 'earning' | 'fee' | 'withholding' | 'refund' | 'payout';
  client_name?: string;
  job_ref?: string;
  currency: string;
  amount: number;
  description?: string;
  external_ref?: string;
  raw?: Record<string, unknown>;
}

export interface Reconciliation {
  id: string;
  owner_id: string;
  wallet_transaction_id: string;
  platform_payout_event_id: string;
  status: 'matched' | 'needs_review' | 'unmatched';
  confidence: number;
  explanation?: Record<string, unknown>;
  created_at: string;
}

export interface ReconciliationLine {
  id: string;
  reconciliation_id: string;
  client_name?: string;
  job_ref?: string;
  gross_amount: number;
  fee_amount: number;
  withholding_amount: number;
  net_amount: number;
  currency: string;
}

export interface MonthlyStatement {
  id: string;
  owner_id: string;
  month: string; // first day of month
  currency: string;
  totals: Record<string, unknown>;
  created_at: string;
}

export interface Export {
  id: string;
  owner_id: string;
  month: string;
  export_type: 'accountant_pack' | 'journal_csv' | 'statement_pdf';
  storage_path?: string;
  status: string;
  created_at: string;
}

export interface Subscription {
  id: string;
  owner_id: string;
  stripe_customer_id?: string;
  stripe_subscription_id?: string;
  status: string;
  price_id?: string;
  current_period_end?: string;
  created_at: string;
  updated_at: string;
}

// Helper functions for database operations
export async function getOrCreateProfile(ownerId: string, email?: string): Promise<Profile | null> {
  if (!appDbAdmin) return null;

  const { data: existing } = await appDbAdmin
    .from('profiles')
    .select('*')
    .eq('owner_id', ownerId)
    .single();

  if (existing) return existing;

  const { data: newProfile, error } = await appDbAdmin
    .from('profiles')
    .insert({
      owner_id: ownerId,
      email,
    })
    .select()
    .single();

  if (error) {
    console.error('Error creating profile:', error);
    return null;
  }

  return newProfile;
}

export async function getUserSubscription(ownerId: string): Promise<Subscription | null> {
  if (!appDbAdmin) return null;

  const { data } = await appDbAdmin
    .from('subscriptions')
    .select('*')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  return data;
}

export function isSubscriptionActive(subscription: Subscription | null): boolean {
  if (!subscription) return false;

  const activeStatuses = ['active', 'trialing'];
  if (!activeStatuses.includes(subscription.status)) return false;

  if (subscription.current_period_end) {
    const endDate = new Date(subscription.current_period_end);
    return endDate > new Date();
  }

  return false;
}
