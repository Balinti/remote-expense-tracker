'use client';

import Button from '@/components/ui/Button';
import { generateSampleData } from '@/lib/sampleData';
import { saveLocalData, getLocalData } from '@/lib/storage';

interface SampleDataButtonProps {
  onDataLoaded: () => void;
}

export default function SampleDataButton({ onDataLoaded }: SampleDataButtonProps) {
  const handleLoadSample = () => {
    const sampleData = generateSampleData();
    const currentData = getLocalData();

    saveLocalData({
      ...currentData,
      walletTransactions: sampleData.walletTransactions,
      platformEvents: sampleData.platformEvents,
      reconciliations: [],
    });

    onDataLoaded();
  };

  return (
    <Button
      onClick={handleLoadSample}
      variant="primary"
      size="lg"
    >
      Load Sample Data
    </Button>
  );
}
