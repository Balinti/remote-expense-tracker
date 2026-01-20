'use client';

import { useState, useRef } from 'react';
import Papa from 'papaparse';
import Button from '@/components/ui/Button';
import { LocalWalletTransaction, LocalPlatformEvent, generateId, getLocalData, saveLocalData } from '@/lib/storage';

interface ImportCsvProps {
  type: 'wallet' | 'platform';
  onImport: () => void;
}

export default function ImportCsv({ type, onImport }: ImportCsvProps) {
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setError(null);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        try {
          const currentData = getLocalData();

          if (type === 'wallet') {
            const transactions = parseWalletTransactions(results.data as Record<string, string>[]);
            saveLocalData({
              ...currentData,
              walletTransactions: [...currentData.walletTransactions, ...transactions],
            });
          } else {
            const events = parsePlatformEvents(results.data as Record<string, string>[]);
            saveLocalData({
              ...currentData,
              platformEvents: [...currentData.platformEvents, ...events],
            });
          }

          setImporting(false);
          onImport();

          if (fileInputRef.current) {
            fileInputRef.current.value = '';
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to parse CSV');
          setImporting(false);
        }
      },
      error: (err) => {
        setError(err.message);
        setImporting(false);
      },
    });
  };

  const parseWalletTransactions = (rows: Record<string, string>[]): LocalWalletTransaction[] => {
    return rows.map((row) => {
      const dateValue = row['date'] || row['Date'] || row['occurred_at'] || row['transaction_date'] || '';
      const amountValue = row['amount'] || row['Amount'] || row['value'] || '';
      const currencyValue = row['currency'] || row['Currency'] || 'USD';
      const descValue = row['description'] || row['Description'] || row['memo'] || '';
      const refValue = row['reference'] || row['Reference'] || row['external_ref'] || '';

      return {
        id: generateId(),
        occurred_at: new Date(dateValue).toISOString(),
        currency: currencyValue.toUpperCase(),
        amount: parseFloat(amountValue) || 0,
        description: descValue,
        external_ref: refValue || undefined,
        raw: row,
      };
    }).filter(t => !isNaN(t.amount) && t.amount !== 0);
  };

  const parsePlatformEvents = (rows: Record<string, string>[]): LocalPlatformEvent[] => {
    return rows.map((row) => {
      const dateValue = row['date'] || row['Date'] || row['occurred_at'] || row['transaction_date'] || '';
      const amountValue = row['amount'] || row['Amount'] || row['value'] || '';
      const currencyValue = row['currency'] || row['Currency'] || 'USD';
      const descValue = row['description'] || row['Description'] || row['memo'] || '';
      const typeValue = row['type'] || row['Type'] || row['event_type'] || 'earning';
      const clientValue = row['client'] || row['Client'] || row['client_name'] || '';
      const jobValue = row['job'] || row['Job'] || row['job_ref'] || '';
      const refValue = row['reference'] || row['Reference'] || row['external_ref'] || '';

      let eventType: LocalPlatformEvent['event_type'] = 'earning';
      const typeLower = typeValue.toLowerCase();
      if (typeLower.includes('fee')) eventType = 'fee';
      else if (typeLower.includes('payout') || typeLower.includes('withdraw')) eventType = 'payout';
      else if (typeLower.includes('withhold')) eventType = 'withholding';
      else if (typeLower.includes('refund')) eventType = 'refund';

      return {
        id: generateId(),
        occurred_at: new Date(dateValue).toISOString(),
        event_type: eventType,
        client_name: clientValue || undefined,
        job_ref: jobValue || undefined,
        currency: currencyValue.toUpperCase(),
        amount: parseFloat(amountValue) || 0,
        description: descValue,
        external_ref: refValue || undefined,
        raw: row,
      };
    }).filter(e => !isNaN(e.amount) && e.amount !== 0);
  };

  const label = type === 'wallet' ? 'Wallet' : 'Platform';

  return (
    <div className="space-y-2">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv"
        onChange={handleFileChange}
        className="hidden"
        id={`csv-input-${type}`}
      />
      <Button
        variant="outline"
        className="cursor-pointer"
        disabled={importing}
        onClick={() => fileInputRef.current?.click()}
      >
        {importing ? 'Importing...' : `Import ${label} CSV`}
      </Button>
      {error && (
        <p className="text-sm text-red-600">{error}</p>
      )}
    </div>
  );
}
