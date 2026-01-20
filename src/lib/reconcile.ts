import { LocalWalletTransaction, LocalPlatformEvent, LocalReconciliation, LocalReconciliationLine, generateId } from './storage';

// Tolerance for amount matching
const AMOUNT_TOLERANCE = 0.50;
// Days tolerance for date matching
const DAYS_TOLERANCE = 5;

export interface ReconciliationResult {
  reconciliations: LocalReconciliation[];
  unmatchedDeposits: LocalWalletTransaction[];
  unmatchedPayouts: LocalPlatformEvent[];
}

/**
 * Main reconciliation engine
 * Matches wallet deposits with platform payouts and allocates earnings
 */
export function runReconciliation(
  walletTransactions: LocalWalletTransaction[],
  platformEvents: LocalPlatformEvent[]
): ReconciliationResult {
  const reconciliations: LocalReconciliation[] = [];
  const matchedWalletIds = new Set<string>();
  const matchedPayoutIds = new Set<string>();

  // Get deposits (positive amounts) and payouts
  const deposits = walletTransactions.filter(t => t.amount > 0);
  const payouts = platformEvents.filter(e => e.event_type === 'payout');
  const earnings = platformEvents.filter(e => e.event_type === 'earning');
  const fees = platformEvents.filter(e => e.event_type === 'fee');
  const withholdings = platformEvents.filter(e => e.event_type === 'withholding');
  const refunds = platformEvents.filter(e => e.event_type === 'refund');

  // Rule 1: Exact external_ref match
  for (const deposit of deposits) {
    if (matchedWalletIds.has(deposit.id) || !deposit.external_ref) continue;

    const matchingPayout = payouts.find(
      p => !matchedPayoutIds.has(p.id) && p.external_ref === deposit.external_ref
    );

    if (matchingPayout) {
      const reconciliation = createReconciliation(
        deposit,
        matchingPayout,
        earnings,
        fees,
        withholdings,
        refunds,
        1.0 // High confidence for exact ref match
      );
      reconciliations.push(reconciliation);
      matchedWalletIds.add(deposit.id);
      matchedPayoutIds.add(matchingPayout.id);
    }
  }

  // Rule 2: Amount + date fuzzy match
  for (const deposit of deposits) {
    if (matchedWalletIds.has(deposit.id)) continue;

    const depositDate = new Date(deposit.occurred_at);
    const depositAmount = deposit.amount;

    // Find payouts within tolerance
    const candidates = payouts.filter(p => {
      if (matchedPayoutIds.has(p.id)) return false;
      if (p.currency !== deposit.currency) return false;

      const payoutDate = new Date(p.occurred_at);
      const daysDiff = Math.abs((depositDate.getTime() - payoutDate.getTime()) / (24 * 60 * 60 * 1000));
      if (daysDiff > DAYS_TOLERANCE) return false;

      const amountDiff = Math.abs(p.amount - depositAmount);
      if (amountDiff > AMOUNT_TOLERANCE) return false;

      return true;
    });

    if (candidates.length === 1) {
      // Single match
      const matchingPayout = candidates[0];
      const amountDiff = Math.abs(matchingPayout.amount - depositAmount);
      const confidence = amountDiff === 0 ? 0.95 : 0.8;

      const reconciliation = createReconciliation(
        deposit,
        matchingPayout,
        earnings,
        fees,
        withholdings,
        refunds,
        confidence
      );
      reconciliations.push(reconciliation);
      matchedWalletIds.add(deposit.id);
      matchedPayoutIds.add(matchingPayout.id);
    } else if (candidates.length > 1) {
      // Multiple candidates - needs review
      const bestCandidate = candidates.reduce((best, current) => {
        const bestDiff = Math.abs(best.amount - depositAmount);
        const currentDiff = Math.abs(current.amount - depositAmount);
        return currentDiff < bestDiff ? current : best;
      });

      const reconciliation = createReconciliation(
        deposit,
        bestCandidate,
        earnings,
        fees,
        withholdings,
        refunds,
        0.5,
        'needs_review'
      );
      reconciliations.push(reconciliation);
      matchedWalletIds.add(deposit.id);
      matchedPayoutIds.add(bestCandidate.id);
    }
  }

  // Remaining unmatched
  const unmatchedDeposits = deposits.filter(d => !matchedWalletIds.has(d.id));
  const unmatchedPayouts = payouts.filter(p => !matchedPayoutIds.has(p.id));

  return {
    reconciliations,
    unmatchedDeposits,
    unmatchedPayouts,
  };
}

/**
 * Create a reconciliation with line items
 */
function createReconciliation(
  deposit: LocalWalletTransaction,
  payout: LocalPlatformEvent,
  earnings: LocalPlatformEvent[],
  fees: LocalPlatformEvent[],
  withholdings: LocalPlatformEvent[],
  refunds: LocalPlatformEvent[],
  confidence: number,
  status: 'matched' | 'needs_review' = 'matched'
): LocalReconciliation {
  // Find earnings that contribute to this payout using FIFO
  const payoutDate = new Date(payout.occurred_at);
  const windowStart = new Date(payoutDate.getTime() - 30 * 24 * 60 * 60 * 1000);

  // Get earnings in the window before payout
  const eligibleEarnings = earnings
    .filter(e => {
      const earnDate = new Date(e.occurred_at);
      return earnDate >= windowStart && earnDate <= payoutDate && e.currency === payout.currency;
    })
    .sort((a, b) => new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime());

  // Allocate earnings FIFO until we cover the gross
  const lines: LocalReconciliationLine[] = [];
  let remainingGross = payout.amount;
  const clientEarnings: Map<string, { gross: number; fee: number; withholding: number }> = new Map();

  for (const earning of eligibleEarnings) {
    if (remainingGross <= 0) break;

    const clientKey = earning.client_name || 'Unknown';
    const allocated = Math.min(earning.amount, remainingGross);

    // Find associated fee
    const relatedFee = fees.find(
      f =>
        f.client_name === earning.client_name &&
        f.job_ref === earning.job_ref &&
        Math.abs(new Date(f.occurred_at).getTime() - new Date(earning.occurred_at).getTime()) < 60000
    );
    const feeAmount = relatedFee ? Math.abs(relatedFee.amount) : 0;

    // Find associated withholding
    const relatedWithholding = withholdings.find(
      w =>
        w.client_name === earning.client_name &&
        w.job_ref === earning.job_ref &&
        Math.abs(new Date(w.occurred_at).getTime() - new Date(earning.occurred_at).getTime()) < 60000
    );
    const withholdingAmount = relatedWithholding ? Math.abs(relatedWithholding.amount) : 0;

    if (!clientEarnings.has(clientKey)) {
      clientEarnings.set(clientKey, { gross: 0, fee: 0, withholding: 0 });
    }
    const client = clientEarnings.get(clientKey)!;
    client.gross += allocated;
    client.fee += (feeAmount * allocated) / earning.amount;
    client.withholding += (withholdingAmount * allocated) / earning.amount;

    remainingGross -= (allocated - (feeAmount * allocated) / earning.amount - (withholdingAmount * allocated) / earning.amount);
  }

  // Create line items per client
  for (const [clientName, amounts] of clientEarnings) {
    const netAmount = amounts.gross - amounts.fee - amounts.withholding;
    lines.push({
      id: generateId(),
      client_name: clientName,
      gross_amount: Math.round(amounts.gross * 100) / 100,
      fee_amount: Math.round(amounts.fee * 100) / 100,
      withholding_amount: Math.round(amounts.withholding * 100) / 100,
      net_amount: Math.round(netAmount * 100) / 100,
      currency: payout.currency,
    });
  }

  // Calculate totals for explanation
  const totalGross = lines.reduce((sum, l) => sum + l.gross_amount, 0);
  const totalFees = lines.reduce((sum, l) => sum + l.fee_amount, 0);
  const totalWithholding = lines.reduce((sum, l) => sum + l.withholding_amount, 0);
  const totalNet = lines.reduce((sum, l) => sum + l.net_amount, 0);

  const explanation = {
    summary: `Deposit of ${deposit.currency} ${deposit.amount.toFixed(2)} matched to platform payout`,
    breakdown: {
      gross_earnings: totalGross,
      platform_fees: totalFees,
      withholdings: totalWithholding,
      net_payout: totalNet,
      actual_deposit: deposit.amount,
      difference: Math.round((deposit.amount - totalNet) * 100) / 100,
    },
    clients: lines.map(l => ({
      name: l.client_name,
      gross: l.gross_amount,
      fees: l.fee_amount,
      net: l.net_amount,
    })),
    mismatch: Math.abs(deposit.amount - totalNet) > 0.01,
  };

  return {
    id: generateId(),
    wallet_transaction_id: deposit.id,
    platform_payout_event_id: payout.id,
    status: explanation.mismatch ? 'needs_review' : status,
    confidence: explanation.mismatch ? Math.min(confidence, 0.7) : confidence,
    explanation,
    created_at: new Date().toISOString(),
    lines,
  };
}

/**
 * Manually match a deposit with a payout
 */
export function manualMatch(
  deposit: LocalWalletTransaction,
  payout: LocalPlatformEvent,
  platformEvents: LocalPlatformEvent[]
): LocalReconciliation {
  const earnings = platformEvents.filter(e => e.event_type === 'earning');
  const fees = platformEvents.filter(e => e.event_type === 'fee');
  const withholdings = platformEvents.filter(e => e.event_type === 'withholding');
  const refunds = platformEvents.filter(e => e.event_type === 'refund');

  return createReconciliation(
    deposit,
    payout,
    earnings,
    fees,
    withholdings,
    refunds,
    1.0,
    'matched'
  );
}

/**
 * Calculate monthly statement totals
 */
export function calculateMonthlyTotals(
  platformEvents: LocalPlatformEvent[],
  month: Date
): Record<string, unknown> {
  const startOfMonth = new Date(month.getFullYear(), month.getMonth(), 1);
  const endOfMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0, 23, 59, 59);

  const eventsInMonth = platformEvents.filter(e => {
    const eventDate = new Date(e.occurred_at);
    return eventDate >= startOfMonth && eventDate <= endOfMonth;
  });

  const earnings = eventsInMonth.filter(e => e.event_type === 'earning');
  const fees = eventsInMonth.filter(e => e.event_type === 'fee');
  const withholdings = eventsInMonth.filter(e => e.event_type === 'withholding');
  const refunds = eventsInMonth.filter(e => e.event_type === 'refund');
  const payouts = eventsInMonth.filter(e => e.event_type === 'payout');

  // Group by client
  const clientTotals: Record<string, { gross: number; fees: number; net: number; jobs: number }> = {};

  for (const earning of earnings) {
    const client = earning.client_name || 'Unknown';
    if (!clientTotals[client]) {
      clientTotals[client] = { gross: 0, fees: 0, net: 0, jobs: 0 };
    }
    clientTotals[client].gross += earning.amount;
    clientTotals[client].jobs += 1;
  }

  for (const fee of fees) {
    const client = fee.client_name || 'Unknown';
    if (!clientTotals[client]) {
      clientTotals[client] = { gross: 0, fees: 0, net: 0, jobs: 0 };
    }
    clientTotals[client].fees += Math.abs(fee.amount);
  }

  for (const client of Object.keys(clientTotals)) {
    clientTotals[client].net = clientTotals[client].gross - clientTotals[client].fees;
  }

  return {
    period: {
      start: startOfMonth.toISOString(),
      end: endOfMonth.toISOString(),
      month: startOfMonth.toISOString().slice(0, 7),
    },
    summary: {
      total_gross: earnings.reduce((sum, e) => sum + e.amount, 0),
      total_fees: fees.reduce((sum, e) => sum + Math.abs(e.amount), 0),
      total_withholdings: withholdings.reduce((sum, e) => sum + Math.abs(e.amount), 0),
      total_refunds: refunds.reduce((sum, e) => sum + Math.abs(e.amount), 0),
      total_payouts: payouts.reduce((sum, e) => sum + e.amount, 0),
      transaction_count: eventsInMonth.length,
    },
    by_client: clientTotals,
  };
}
