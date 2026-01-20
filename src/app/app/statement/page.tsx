'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Button from '@/components/ui/Button';
import PaywallModal from '@/components/PaywallModal';
import { useAuth } from '@/contexts/AuthContext';
import { getLocalData, LocalPlatformEvent } from '@/lib/storage';
import { calculateMonthlyTotals } from '@/lib/reconcile';

export default function StatementPage() {
  const { user } = useAuth();
  const [platformEvents, setPlatformEvents] = useState<LocalPlatformEvent[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date());
  const [showPaywall, setShowPaywall] = useState(false);
  const [paywallFeature, setPaywallFeature] = useState('');
  const isPro = false; // TODO: Check subscription status

  useEffect(() => {
    const data = getLocalData();
    setPlatformEvents(data.platformEvents);
  }, []);

  // Get available months
  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    platformEvents.forEach(e => {
      const date = new Date(e.occurred_at);
      months.add(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
    });
    return Array.from(months).sort().reverse();
  }, [platformEvents]);

  // Calculate statement for selected month
  const statement = useMemo(() => {
    if (platformEvents.length === 0) return null;
    return calculateMonthlyTotals(platformEvents, selectedMonth);
  }, [platformEvents, selectedMonth]);

  const handleExportCSV = () => {
    if (!isPro && !user) {
      setPaywallFeature('Full CSV Export');
      setShowPaywall(true);
      return;
    }

    // Generate and download CSV
    if (!statement) return;

    const summary = statement.summary as {
      total_gross: number;
      total_fees: number;
      total_withholdings: number;
      total_payouts: number;
      transaction_count: number;
    };

    const clientTotals = statement.by_client as Record<string, { gross: number; fees: number; net: number; jobs: number }>;

    const lines = [
      'Remote Expense Tracker - Monthly Statement',
      `Month: ${(statement.period as { month: string }).month}`,
      '',
      'Summary',
      `Total Gross Earnings,$${summary.total_gross.toFixed(2)}`,
      `Total Platform Fees,$${summary.total_fees.toFixed(2)}`,
      `Total Withholdings,$${summary.total_withholdings.toFixed(2)}`,
      `Total Payouts,$${summary.total_payouts.toFixed(2)}`,
      `Transaction Count,${summary.transaction_count}`,
      '',
      'By Client',
      'Client,Gross,Fees,Net,Jobs',
      ...Object.entries(clientTotals).map(([client, data]) =>
        `${client},$${data.gross.toFixed(2)},$${data.fees.toFixed(2)},$${data.net.toFixed(2)},${data.jobs}`
      ),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `statement-${(statement.period as { month: string }).month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    if (!isPro) {
      setPaywallFeature('PDF Export');
      setShowPaywall(true);
      return;
    }
    // TODO: Generate PDF via API
    alert('PDF export coming soon!');
  };

  if (platformEvents.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center py-12">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">No Data Yet</h2>
          <p className="text-gray-600 mb-6">
            Import data or load sample data to view monthly statements.
          </p>
          <Link href="/app">
            <Button>Go to Dashboard</Button>
          </Link>
        </div>
      </div>
    );
  }

  const summary = statement?.summary as {
    total_gross: number;
    total_fees: number;
    total_withholdings: number;
    total_payouts: number;
    transaction_count: number;
  } | undefined;

  const clientTotals = statement?.by_client as Record<string, { gross: number; fees: number; net: number; jobs: number }> | undefined;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Monthly Statement</h1>
          <p className="text-gray-600">Summary of your freelance earnings and fees</p>
        </div>
        <Link href="/app">
          <Button variant="outline">Back to Dashboard</Button>
        </Link>
      </div>

      {/* Month Picker */}
      <div className="mb-8">
        <label className="block text-sm font-medium text-gray-700 mb-2">Select Month</label>
        <select
          value={`${selectedMonth.getFullYear()}-${String(selectedMonth.getMonth() + 1).padStart(2, '0')}`}
          onChange={(e) => {
            const [year, month] = e.target.value.split('-').map(Number);
            setSelectedMonth(new Date(year, month - 1, 1));
          }}
          className="block w-full max-w-xs px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
        >
          {availableMonths.map((month) => (
            <option key={month} value={month}>
              {new Date(month + '-01').toLocaleDateString('en-US', { year: 'numeric', month: 'long' })}
            </option>
          ))}
        </select>
      </div>

      {statement && summary && (
        <>
          {/* Summary Cards */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <div className="bg-white rounded-xl shadow-sm border p-6">
              <div className="text-sm text-gray-500 mb-1">Gross Earnings</div>
              <div className="text-2xl font-bold text-gray-900">${summary.total_gross.toFixed(2)}</div>
            </div>
            <div className="bg-white rounded-xl shadow-sm border p-6">
              <div className="text-sm text-gray-500 mb-1">Platform Fees</div>
              <div className="text-2xl font-bold text-red-600">-${summary.total_fees.toFixed(2)}</div>
            </div>
            <div className="bg-white rounded-xl shadow-sm border p-6">
              <div className="text-sm text-gray-500 mb-1">Net Payouts</div>
              <div className="text-2xl font-bold text-green-600">${summary.total_payouts.toFixed(2)}</div>
            </div>
            <div className="bg-white rounded-xl shadow-sm border p-6">
              <div className="text-sm text-gray-500 mb-1">Transactions</div>
              <div className="text-2xl font-bold text-gray-900">{summary.transaction_count}</div>
            </div>
          </div>

          {/* Effective Rate */}
          <div className="bg-blue-50 rounded-xl p-6 mb-8">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-blue-700 mb-1">Effective Fee Rate</div>
                <div className="text-3xl font-bold text-blue-900">
                  {summary.total_gross > 0
                    ? ((summary.total_fees / summary.total_gross) * 100).toFixed(1)
                    : 0}%
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm text-blue-700 mb-1">Take-Home Rate</div>
                <div className="text-3xl font-bold text-blue-900">
                  {summary.total_gross > 0
                    ? (((summary.total_gross - summary.total_fees) / summary.total_gross) * 100).toFixed(1)
                    : 0}%
                </div>
              </div>
            </div>
          </div>

          {/* Client Breakdown Table */}
          {clientTotals && Object.keys(clientTotals).length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border overflow-hidden mb-8">
              <div className="px-6 py-4 border-b">
                <h3 className="font-semibold text-gray-900">By Client</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Client</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Gross</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Fees</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Net</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Jobs</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {Object.entries(clientTotals)
                      .sort(([, a], [, b]) => b.gross - a.gross)
                      .map(([client, data]) => (
                        <tr key={client} className="hover:bg-gray-50">
                          <td className="px-6 py-4 text-sm font-medium text-gray-900">{client}</td>
                          <td className="px-6 py-4 text-sm text-right text-gray-900">${data.gross.toFixed(2)}</td>
                          <td className="px-6 py-4 text-sm text-right text-red-600">-${data.fees.toFixed(2)}</td>
                          <td className="px-6 py-4 text-sm text-right text-green-600">${data.net.toFixed(2)}</td>
                          <td className="px-6 py-4 text-sm text-right text-gray-600">{data.jobs}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Export Buttons */}
          <div className="flex gap-4">
            <Button onClick={handleExportCSV} variant="outline">
              <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Export CSV
            </Button>
            <Button onClick={handleExportPDF} variant="outline">
              <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
              Export PDF
              {!isPro && <span className="ml-1 text-xs text-blue-600">(Pro)</span>}
            </Button>
          </div>
        </>
      )}

      <PaywallModal
        isOpen={showPaywall}
        onClose={() => setShowPaywall(false)}
        feature={paywallFeature}
      />
    </div>
  );
}
