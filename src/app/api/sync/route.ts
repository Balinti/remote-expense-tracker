import { NextRequest, NextResponse } from 'next/server';
import { validateAuthToken, extractBearerToken } from '@/lib/authServer';
import { appDbAdmin, getOrCreateProfile } from '@/lib/appDb';

interface SyncData {
  walletTransactions: Array<{
    id: string;
    occurred_at: string;
    currency: string;
    amount: number;
    description?: string;
    external_ref?: string;
    raw?: Record<string, unknown>;
  }>;
  platformEvents: Array<{
    id: string;
    occurred_at: string;
    event_type: 'earning' | 'fee' | 'withholding' | 'refund' | 'payout';
    client_name?: string;
    job_ref?: string;
    currency: string;
    amount: number;
    description?: string;
    external_ref?: string;
    raw?: Record<string, unknown>;
  }>;
  reconciliations: Array<{
    id: string;
    wallet_transaction_id: string;
    platform_payout_event_id: string;
    status: 'matched' | 'needs_review' | 'unmatched';
    confidence: number;
    explanation?: Record<string, unknown>;
    created_at: string;
  }>;
}

export async function POST(request: NextRequest) {
  try {
    // Validate auth token
    const authHeader = request.headers.get('authorization');
    const token = extractBearerToken(authHeader);

    if (!token) {
      return NextResponse.json(
        { error: 'No authorization token provided' },
        { status: 401 }
      );
    }

    const user = await validateAuthToken(token);

    if (!user) {
      return NextResponse.json(
        { error: 'Invalid or expired token' },
        { status: 401 }
      );
    }

    // Check if app DB is configured
    if (!appDbAdmin) {
      return NextResponse.json(
        { error: 'Database not configured' },
        { status: 500 }
      );
    }

    // Parse request body
    const data: SyncData = await request.json();

    // Ensure profile exists
    await getOrCreateProfile(user.id, user.email);

    // Sync wallet transactions
    if (data.walletTransactions?.length > 0) {
      const walletData = data.walletTransactions.map(t => ({
        id: t.id,
        owner_id: user.id,
        occurred_at: t.occurred_at,
        currency: t.currency,
        amount: t.amount,
        description: t.description,
        external_ref: t.external_ref,
        raw: t.raw,
      }));

      const { error: walletError } = await appDbAdmin
        .from('wallet_transactions')
        .upsert(walletData, { onConflict: 'id' });

      if (walletError) {
        console.error('Error syncing wallet transactions:', walletError);
      }
    }

    // Sync platform events
    if (data.platformEvents?.length > 0) {
      const platformData = data.platformEvents.map(e => ({
        id: e.id,
        owner_id: user.id,
        occurred_at: e.occurred_at,
        event_type: e.event_type,
        client_name: e.client_name,
        job_ref: e.job_ref,
        currency: e.currency,
        amount: e.amount,
        description: e.description,
        external_ref: e.external_ref,
        raw: e.raw,
      }));

      const { error: platformError } = await appDbAdmin
        .from('platform_events')
        .upsert(platformData, { onConflict: 'id' });

      if (platformError) {
        console.error('Error syncing platform events:', platformError);
      }
    }

    // Sync reconciliations
    if (data.reconciliations?.length > 0) {
      const reconData = data.reconciliations.map(r => ({
        id: r.id,
        owner_id: user.id,
        wallet_transaction_id: r.wallet_transaction_id,
        platform_payout_event_id: r.platform_payout_event_id,
        status: r.status,
        confidence: r.confidence,
        explanation: r.explanation,
        created_at: r.created_at,
      }));

      const { error: reconError } = await appDbAdmin
        .from('reconciliations')
        .upsert(reconData, { onConflict: 'id' });

      if (reconError) {
        console.error('Error syncing reconciliations:', reconError);
      }
    }

    return NextResponse.json({
      success: true,
      synced: {
        walletTransactions: data.walletTransactions?.length || 0,
        platformEvents: data.platformEvents?.length || 0,
        reconciliations: data.reconciliations?.length || 0,
      },
    });
  } catch (error) {
    console.error('Sync error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
