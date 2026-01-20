// Local storage key for anonymous data
const STORAGE_KEY = 'ret_v1';

export interface LocalWalletTransaction {
  id: string;
  occurred_at: string;
  currency: string;
  amount: number;
  description?: string;
  external_ref?: string;
  raw?: Record<string, unknown>;
}

export interface LocalPlatformEvent {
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
}

export interface LocalReconciliation {
  id: string;
  wallet_transaction_id: string;
  platform_payout_event_id: string;
  status: 'matched' | 'needs_review' | 'unmatched';
  confidence: number;
  explanation?: Record<string, unknown>;
  created_at: string;
  lines?: LocalReconciliationLine[];
}

export interface LocalReconciliationLine {
  id: string;
  client_name?: string;
  job_ref?: string;
  gross_amount: number;
  fee_amount: number;
  withholding_amount: number;
  net_amount: number;
  currency: string;
}

export interface LocalData {
  walletTransactions: LocalWalletTransaction[];
  platformEvents: LocalPlatformEvent[];
  reconciliations: LocalReconciliation[];
  synced?: boolean;
  lastUpdated?: string;
}

const emptyData: LocalData = {
  walletTransactions: [],
  platformEvents: [],
  reconciliations: [],
  synced: false,
};

// Get data from localStorage
export function getLocalData(): LocalData {
  if (typeof window === 'undefined') return emptyData;

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return emptyData;

    return JSON.parse(stored) as LocalData;
  } catch {
    return emptyData;
  }
}

// Save data to localStorage
export function saveLocalData(data: LocalData): void {
  if (typeof window === 'undefined') return;

  try {
    const toSave = {
      ...data,
      lastUpdated: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
  } catch (err) {
    console.error('Error saving to localStorage:', err);
  }
}

// Update wallet transactions
export function updateWalletTransactions(transactions: LocalWalletTransaction[]): void {
  const current = getLocalData();
  saveLocalData({
    ...current,
    walletTransactions: transactions,
  });
}

// Update platform events
export function updatePlatformEvents(events: LocalPlatformEvent[]): void {
  const current = getLocalData();
  saveLocalData({
    ...current,
    platformEvents: events,
  });
}

// Update reconciliations
export function updateReconciliations(reconciliations: LocalReconciliation[]): void {
  const current = getLocalData();
  saveLocalData({
    ...current,
    reconciliations: reconciliations,
  });
}

// Mark as synced
export function markAsSynced(): void {
  const current = getLocalData();
  saveLocalData({
    ...current,
    synced: true,
  });
}

// Check if has unsaved data
export function hasUnsyncedData(): boolean {
  const data = getLocalData();
  if (data.synced) return false;

  return (
    data.walletTransactions.length > 0 ||
    data.platformEvents.length > 0 ||
    data.reconciliations.length > 0
  );
}

// Clear local data
export function clearLocalData(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
}

// Generate unique ID
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}
