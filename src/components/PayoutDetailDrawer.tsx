'use client';

import { LocalReconciliation, LocalWalletTransaction, LocalPlatformEvent } from '@/lib/storage';

interface PayoutDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  reconciliation: LocalReconciliation | null;
  deposit: LocalWalletTransaction | null;
  payout: LocalPlatformEvent | null;
}

export default function PayoutDetailDrawer({
  isOpen,
  onClose,
  reconciliation,
  deposit,
  payout,
}: PayoutDetailDrawerProps) {
  if (!isOpen) return null;

  const explanation = reconciliation?.explanation as {
    summary?: string;
    breakdown?: {
      gross_earnings: number;
      platform_fees: number;
      withholdings: number;
      net_payout: number;
      actual_deposit: number;
      difference: number;
    };
    clients?: Array<{ name: string; gross: number; fees: number; net: number }>;
    mismatch?: boolean;
  } | undefined;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />
      <div className="relative bg-white w-full max-w-lg h-full overflow-auto shadow-xl">
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Payout Breakdown</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-500"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Deposit Info */}
          {deposit && (
            <div className="bg-green-50 rounded-lg p-4">
              <h3 className="text-sm font-medium text-green-800 mb-2">Wallet Deposit</h3>
              <div className="space-y-1">
                <p className="text-2xl font-bold text-green-900">
                  {deposit.currency} {deposit.amount.toFixed(2)}
                </p>
                <p className="text-sm text-green-700">
                  {new Date(deposit.occurred_at).toLocaleDateString()}
                </p>
                {deposit.description && (
                  <p className="text-sm text-green-600">{deposit.description}</p>
                )}
                {deposit.external_ref && (
                  <p className="text-xs text-green-500">Ref: {deposit.external_ref}</p>
                )}
              </div>
            </div>
          )}

          {/* Status Badge */}
          {reconciliation && (
            <div className="flex items-center gap-2">
              <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                reconciliation.status === 'matched'
                  ? 'bg-green-100 text-green-800'
                  : reconciliation.status === 'needs_review'
                  ? 'bg-yellow-100 text-yellow-800'
                  : 'bg-red-100 text-red-800'
              }`}>
                {reconciliation.status === 'matched' ? 'Matched' :
                 reconciliation.status === 'needs_review' ? 'Needs Review' : 'Unmatched'}
              </span>
              <span className="text-sm text-gray-500">
                {Math.round(reconciliation.confidence * 100)}% confidence
              </span>
            </div>
          )}

          {/* Explanation */}
          {explanation && (
            <>
              {explanation.summary && (
                <p className="text-sm text-gray-600">{explanation.summary}</p>
              )}

              {/* Breakdown */}
              {explanation.breakdown && (
                <div className="bg-gray-50 rounded-lg p-4">
                  <h3 className="text-sm font-medium text-gray-700 mb-3">Gross to Net Breakdown</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Gross Earnings</span>
                      <span className="text-sm font-medium">${explanation.breakdown.gross_earnings.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-red-600">
                      <span className="text-sm">- Platform Fees</span>
                      <span className="text-sm font-medium">${explanation.breakdown.platform_fees.toFixed(2)}</span>
                    </div>
                    {explanation.breakdown.withholdings > 0 && (
                      <div className="flex justify-between text-red-600">
                        <span className="text-sm">- Withholdings</span>
                        <span className="text-sm font-medium">${explanation.breakdown.withholdings.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="border-t pt-2 flex justify-between font-medium">
                      <span className="text-sm">Net Payout</span>
                      <span className="text-sm">${explanation.breakdown.net_payout.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-green-600">
                      <span className="text-sm">Actual Deposit</span>
                      <span className="text-sm font-medium">${explanation.breakdown.actual_deposit.toFixed(2)}</span>
                    </div>
                    {explanation.breakdown.difference !== 0 && (
                      <div className="flex justify-between text-yellow-600">
                        <span className="text-sm">Difference</span>
                        <span className="text-sm font-medium">${explanation.breakdown.difference.toFixed(2)}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Client Breakdown */}
              {explanation.clients && explanation.clients.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-gray-700 mb-3">By Client</h3>
                  <div className="space-y-2">
                    {explanation.clients.map((client, index) => (
                      <div key={index} className="bg-white border rounded-lg p-3">
                        <div className="flex justify-between items-start">
                          <span className="text-sm font-medium text-gray-900">{client.name || 'Unknown'}</span>
                          <span className="text-sm text-green-600">${client.net.toFixed(2)}</span>
                        </div>
                        <div className="mt-1 flex gap-4 text-xs text-gray-500">
                          <span>Gross: ${client.gross.toFixed(2)}</span>
                          <span>Fees: ${client.fees.toFixed(2)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Mismatch Warning */}
              {explanation.mismatch && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                  <div className="flex gap-2">
                    <svg className="w-5 h-5 text-yellow-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <div>
                      <p className="text-sm font-medium text-yellow-800">Amount Mismatch</p>
                      <p className="text-sm text-yellow-700 mt-1">
                        The calculated net payout differs from the actual deposit. This could be due to currency conversion fees, timing differences, or missing transactions.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Payout Info */}
          {payout && (
            <div className="bg-blue-50 rounded-lg p-4">
              <h3 className="text-sm font-medium text-blue-800 mb-2">Platform Payout</h3>
              <div className="space-y-1">
                <p className="text-lg font-semibold text-blue-900">
                  {payout.currency} {payout.amount.toFixed(2)}
                </p>
                <p className="text-sm text-blue-700">
                  {new Date(payout.occurred_at).toLocaleDateString()}
                </p>
                {payout.description && (
                  <p className="text-sm text-blue-600">{payout.description}</p>
                )}
                {payout.external_ref && (
                  <p className="text-xs text-blue-500">Ref: {payout.external_ref}</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
