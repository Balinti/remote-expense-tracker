'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Button from '@/components/ui/Button';
import SampleDataButton from '@/components/SampleDataButton';
import ImportCsv from '@/components/ImportCsv';
import PayoutDetailDrawer from '@/components/PayoutDetailDrawer';
import SyncPrompt from '@/components/SyncPrompt';
import Modal from '@/components/ui/Modal';
import { useAuth } from '@/contexts/AuthContext';
import {
  getLocalData,
  updateReconciliations,
  hasUnsyncedData,
  LocalWalletTransaction,
  LocalPlatformEvent,
  LocalReconciliation,
} from '@/lib/storage';
import { runReconciliation, ReconciliationResult } from '@/lib/reconcile';

type Step = 'import' | 'reconcile' | 'view';

export default function AppPage() {
  const { user, signIn } = useAuth();
  const [currentStep, setCurrentStep] = useState<Step>('import');
  const [dataLoaded, setDataLoaded] = useState(false);
  const [walletTransactions, setWalletTransactions] = useState<LocalWalletTransaction[]>([]);
  const [platformEvents, setPlatformEvents] = useState<LocalPlatformEvent[]>([]);
  const [reconciliations, setReconciliations] = useState<LocalReconciliation[]>([]);
  const [unmatchedDeposits, setUnmatchedDeposits] = useState<LocalWalletTransaction[]>([]);
  const [selectedReconciliation, setSelectedReconciliation] = useState<LocalReconciliation | null>(null);
  const [selectedDeposit, setSelectedDeposit] = useState<LocalWalletTransaction | null>(null);
  const [selectedPayout, setSelectedPayout] = useState<LocalPlatformEvent | null>(null);
  const [showDrawer, setShowDrawer] = useState(false);
  const [showSignInPrompt, setShowSignInPrompt] = useState(false);
  const [showSyncPrompt, setShowSyncPrompt] = useState(false);
  const [hasShownPrompt, setHasShownPrompt] = useState(false);

  const loadData = useCallback(() => {
    const data = getLocalData();
    setWalletTransactions(data.walletTransactions);
    setPlatformEvents(data.platformEvents);
    setReconciliations(data.reconciliations);
    setDataLoaded(data.walletTransactions.length > 0 || data.platformEvents.length > 0);

    if (data.walletTransactions.length > 0 || data.platformEvents.length > 0) {
      setCurrentStep('reconcile');
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Check for sync prompt on sign in
  useEffect(() => {
    if (user && hasUnsyncedData()) {
      setShowSyncPrompt(true);
    }
  }, [user]);

  const handleDataLoaded = () => {
    loadData();
    setCurrentStep('reconcile');
  };

  const handleRunReconciliation = () => {
    const result: ReconciliationResult = runReconciliation(walletTransactions, platformEvents);
    setReconciliations(result.reconciliations);
    setUnmatchedDeposits(result.unmatchedDeposits);
    updateReconciliations(result.reconciliations);
    setCurrentStep('view');
  };

  const handleViewPayout = (reconciliation: LocalReconciliation) => {
    const deposit = walletTransactions.find(t => t.id === reconciliation.wallet_transaction_id);
    const payout = platformEvents.find(e => e.id === reconciliation.platform_payout_event_id);

    setSelectedReconciliation(reconciliation);
    setSelectedDeposit(deposit || null);
    setSelectedPayout(payout || null);
    setShowDrawer(true);

    // Show sign-in prompt after first reconciliation view
    if (!user && !hasShownPrompt) {
      setHasShownPrompt(true);
      setTimeout(() => {
        setShowSignInPrompt(true);
      }, 2000);
    }
  };

  const steps = [
    { id: 'import', label: 'Import Data', completed: dataLoaded },
    { id: 'reconcile', label: 'Reconcile', completed: reconciliations.length > 0 },
    { id: 'view', label: 'View Results', completed: false },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Stepper */}
      <div className="mb-8">
        <nav className="flex items-center justify-center">
          {steps.map((step, index) => (
            <div key={step.id} className="flex items-center">
              <button
                onClick={() => {
                  if (step.id === 'import') setCurrentStep('import');
                  else if (step.id === 'reconcile' && dataLoaded) setCurrentStep('reconcile');
                  else if (step.id === 'view' && reconciliations.length > 0) setCurrentStep('view');
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                  currentStep === step.id
                    ? 'bg-blue-100 text-blue-700'
                    : step.completed
                    ? 'text-green-600 hover:bg-green-50'
                    : 'text-gray-400'
                }`}
                disabled={!step.completed && step.id !== currentStep}
              >
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-sm font-medium ${
                  step.completed
                    ? 'bg-green-500 text-white'
                    : currentStep === step.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-200 text-gray-500'
                }`}>
                  {step.completed ? (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    index + 1
                  )}
                </div>
                <span className="font-medium">{step.label}</span>
              </button>
              {index < steps.length - 1 && (
                <div className={`w-12 h-0.5 mx-2 ${step.completed ? 'bg-green-500' : 'bg-gray-200'}`} />
              )}
            </div>
          ))}
        </nav>
      </div>

      {/* Step Content */}
      {currentStep === 'import' && (
        <div className="max-w-2xl mx-auto">
          <div className="bg-white rounded-xl shadow-sm border p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Get Started</h2>
            <p className="text-gray-600 mb-8">
              Load sample data to explore the app, or import your own transaction data.
            </p>

            <div className="space-y-6">
              <div className="p-6 bg-blue-50 rounded-lg">
                <h3 className="font-semibold text-gray-900 mb-2">Quick Start with Sample Data</h3>
                <p className="text-sm text-gray-600 mb-4">
                  Try the app instantly with realistic sample transactions from the last 30 days.
                </p>
                <SampleDataButton onDataLoaded={handleDataLoaded} />
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-4 bg-white text-gray-500">or import your own</span>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="p-4 border rounded-lg">
                  <h4 className="font-medium text-gray-900 mb-2">Wallet Transactions</h4>
                  <p className="text-xs text-gray-500 mb-3">
                    Wise, PayPal, bank deposits
                  </p>
                  <ImportCsv type="wallet" onImport={handleDataLoaded} />
                </div>
                <div className="p-4 border rounded-lg">
                  <h4 className="font-medium text-gray-900 mb-2">Platform Earnings</h4>
                  <p className="text-xs text-gray-500 mb-3">
                    Upwork, Fiverr, Freelancer
                  </p>
                  <ImportCsv type="platform" onImport={handleDataLoaded} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {currentStep === 'reconcile' && (
        <div className="max-w-2xl mx-auto">
          <div className="bg-white rounded-xl shadow-sm border p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Ready to Reconcile</h2>

            <div className="grid sm:grid-cols-2 gap-4 mb-8">
              <div className="p-4 bg-green-50 rounded-lg">
                <div className="text-2xl font-bold text-green-700">{walletTransactions.length}</div>
                <div className="text-sm text-green-600">Wallet Transactions</div>
              </div>
              <div className="p-4 bg-blue-50 rounded-lg">
                <div className="text-2xl font-bold text-blue-700">{platformEvents.length}</div>
                <div className="text-sm text-blue-600">Platform Events</div>
              </div>
            </div>

            <p className="text-gray-600 mb-6">
              Click the button below to match wallet deposits with platform payouts and
              calculate the gross-to-net breakdown for each.
            </p>

            <Button onClick={handleRunReconciliation} size="lg" className="w-full">
              Run Reconciliation
            </Button>
          </div>
        </div>
      )}

      {currentStep === 'view' && (
        <div>
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-gray-900">Reconciliation Results</h2>
            <Link href="/app/statement">
              <Button variant="outline">View Monthly Statement</Button>
            </Link>
          </div>

          {/* Summary Cards */}
          <div className="grid sm:grid-cols-3 gap-4 mb-8">
            <div className="bg-green-50 rounded-lg p-4">
              <div className="text-2xl font-bold text-green-700">{reconciliations.filter(r => r.status === 'matched').length}</div>
              <div className="text-sm text-green-600">Matched</div>
            </div>
            <div className="bg-yellow-50 rounded-lg p-4">
              <div className="text-2xl font-bold text-yellow-700">{reconciliations.filter(r => r.status === 'needs_review').length}</div>
              <div className="text-sm text-yellow-600">Needs Review</div>
            </div>
            <div className="bg-red-50 rounded-lg p-4">
              <div className="text-2xl font-bold text-red-700">{unmatchedDeposits.length}</div>
              <div className="text-sm text-red-600">Unmatched</div>
            </div>
          </div>

          {/* Reconciled Deposits Table */}
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <div className="px-6 py-4 border-b">
              <h3 className="font-semibold text-gray-900">Wallet Deposits</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Description</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {reconciliations.map((rec) => {
                    const deposit = walletTransactions.find(t => t.id === rec.wallet_transaction_id);
                    if (!deposit) return null;

                    return (
                      <tr key={rec.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 text-sm text-gray-900">
                          {new Date(deposit.occurred_at).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 text-sm font-medium text-gray-900">
                          {deposit.currency} {deposit.amount.toFixed(2)}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600">
                          {deposit.description || '-'}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                            rec.status === 'matched'
                              ? 'bg-green-100 text-green-800'
                              : rec.status === 'needs_review'
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-red-100 text-red-800'
                          }`}>
                            {rec.status === 'matched' ? 'Matched' :
                             rec.status === 'needs_review' ? 'Needs Review' : 'Unmatched'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleViewPayout(rec)}
                          >
                            Explain
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                  {unmatchedDeposits.map((deposit) => (
                    <tr key={deposit.id} className="hover:bg-gray-50 bg-red-50/50">
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {new Date(deposit.occurred_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-gray-900">
                        {deposit.currency} {deposit.amount.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {deposit.description || '-'}
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-1 text-xs font-medium rounded-full bg-red-100 text-red-800">
                          Unmatched
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm text-gray-400">No match found</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Payout Detail Drawer */}
      <PayoutDetailDrawer
        isOpen={showDrawer}
        onClose={() => setShowDrawer(false)}
        reconciliation={selectedReconciliation}
        deposit={selectedDeposit}
        payout={selectedPayout}
      />

      {/* Sign In Prompt */}
      <Modal
        isOpen={showSignInPrompt}
        onClose={() => setShowSignInPrompt(false)}
        title="Save Your Progress"
      >
        <div className="text-center">
          <div className="mx-auto w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mb-4">
            <svg className="w-6 h-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
            </svg>
          </div>
          <p className="text-gray-600 mb-6">
            Sign in with Google to save your reconciliation data and access it from any device.
          </p>
          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowSignInPrompt(false)}
            >
              Later
            </Button>
            <Button
              variant="primary"
              className="flex-1"
              onClick={() => {
                setShowSignInPrompt(false);
                signIn();
              }}
            >
              Sign in with Google
            </Button>
          </div>
        </div>
      </Modal>

      {/* Sync Prompt */}
      <SyncPrompt
        isOpen={showSyncPrompt}
        onClose={() => setShowSyncPrompt(false)}
        onSyncComplete={loadData}
      />
    </div>
  );
}
