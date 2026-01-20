import { LocalWalletTransaction, LocalPlatformEvent, generateId } from './storage';

// Generate sample data for demo
export function generateSampleData(): {
  walletTransactions: LocalWalletTransaction[];
  platformEvents: LocalPlatformEvent[];
} {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  // Sample clients
  const clients = [
    { name: 'Acme Corp', jobRef: 'ACM-2024-001' },
    { name: 'TechStart Inc', jobRef: 'TSI-2024-015' },
    { name: 'Global Media', jobRef: 'GM-2024-008' },
    { name: 'Innovate Labs', jobRef: 'IL-2024-022' },
    { name: 'Digital Ventures', jobRef: 'DV-2024-003' },
  ];

  const platformEvents: LocalPlatformEvent[] = [];
  const walletTransactions: LocalWalletTransaction[] = [];

  // Generate earnings, fees, and payouts
  const currentDate = new Date(thirtyDaysAgo);
  let accumulatedEarnings = 0;
  let accumulatedFees = 0;
  let payoutCounter = 1;

  while (currentDate < now) {
    // Generate 2-4 earnings per day randomly
    const earningsCount = Math.floor(Math.random() * 3) + 2;

    for (let i = 0; i < earningsCount; i++) {
      const client = clients[Math.floor(Math.random() * clients.length)];
      const grossAmount = Math.round((Math.random() * 500 + 100) * 100) / 100;
      const feeRate = 0.10 + Math.random() * 0.05; // 10-15% fee
      const feeAmount = Math.round(grossAmount * feeRate * 100) / 100;
      // withholdingAmount could be added for more complex scenarios

      // Earning event
      platformEvents.push({
        id: generateId(),
        occurred_at: new Date(currentDate.getTime() + Math.random() * 12 * 60 * 60 * 1000).toISOString(),
        event_type: 'earning',
        client_name: client.name,
        job_ref: client.jobRef,
        currency: 'USD',
        amount: grossAmount,
        description: `Payment for ${client.name} project`,
      });

      // Fee event
      platformEvents.push({
        id: generateId(),
        occurred_at: new Date(currentDate.getTime() + Math.random() * 12 * 60 * 60 * 1000).toISOString(),
        event_type: 'fee',
        client_name: client.name,
        job_ref: client.jobRef,
        currency: 'USD',
        amount: -feeAmount,
        description: `Platform fee for ${client.name} project`,
      });

      accumulatedEarnings += grossAmount;
      accumulatedFees += feeAmount;
    }

    // Create payout every 7 days or if accumulated > 1000
    const dayOfMonth = currentDate.getDate();
    if (dayOfMonth % 7 === 0 || accumulatedEarnings > 1000) {
      const netPayout = Math.round((accumulatedEarnings - accumulatedFees) * 100) / 100;

      if (netPayout > 0) {
        const payoutDate = new Date(currentDate.getTime() + 18 * 60 * 60 * 1000); // End of day
        const externalRef = `WS${payoutDate.getFullYear()}${String(payoutDate.getMonth() + 1).padStart(2, '0')}${String(payoutDate.getDate()).padStart(2, '0')}-${String(payoutCounter).padStart(4, '0')}`;

        // Platform payout event
        platformEvents.push({
          id: generateId(),
          occurred_at: payoutDate.toISOString(),
          event_type: 'payout',
          currency: 'USD',
          amount: netPayout,
          description: `Weekly payout`,
          external_ref: externalRef,
        });

        // Wallet deposit (arrives 1-3 days later)
        const depositDate = new Date(payoutDate.getTime() + (1 + Math.random() * 2) * 24 * 60 * 60 * 1000);
        walletTransactions.push({
          id: generateId(),
          occurred_at: depositDate.toISOString(),
          currency: 'USD',
          amount: netPayout,
          description: `Deposit from Wise`,
          external_ref: externalRef,
        });

        accumulatedEarnings = 0;
        accumulatedFees = 0;
        payoutCounter++;
      }
    }

    // Move to next day
    currentDate.setDate(currentDate.getDate() + 1);
  }

  // Sort by date
  platformEvents.sort((a, b) => new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime());
  walletTransactions.sort((a, b) => new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime());

  return {
    walletTransactions,
    platformEvents,
  };
}
