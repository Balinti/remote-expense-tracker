-- Remote Expense Tracker Schema
-- App-specific database tables (do not modify user_tracking)

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL UNIQUE,
  email TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Sources (wallet or platform)
CREATE TABLE IF NOT EXISTS sources (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('wallet', 'platform')),
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sources_owner ON sources(owner_id);

-- Wallet transactions
CREATE TABLE IF NOT EXISTS wallet_transactions (
  id TEXT PRIMARY KEY,
  owner_id UUID NOT NULL,
  source_id UUID REFERENCES sources(id),
  occurred_at TIMESTAMPTZ NOT NULL,
  currency TEXT NOT NULL,
  amount NUMERIC(15, 2) NOT NULL,
  description TEXT,
  external_ref TEXT,
  raw JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_wallet_transactions_owner ON wallet_transactions(owner_id);
CREATE INDEX idx_wallet_transactions_occurred ON wallet_transactions(occurred_at);
CREATE INDEX idx_wallet_transactions_external_ref ON wallet_transactions(external_ref);

-- Platform events
CREATE TABLE IF NOT EXISTS platform_events (
  id TEXT PRIMARY KEY,
  owner_id UUID NOT NULL,
  source_id UUID REFERENCES sources(id),
  occurred_at TIMESTAMPTZ NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('earning', 'fee', 'withholding', 'refund', 'payout')),
  client_name TEXT,
  job_ref TEXT,
  currency TEXT NOT NULL,
  amount NUMERIC(15, 2) NOT NULL,
  description TEXT,
  external_ref TEXT,
  raw JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_platform_events_owner ON platform_events(owner_id);
CREATE INDEX idx_platform_events_occurred ON platform_events(occurred_at);
CREATE INDEX idx_platform_events_type ON platform_events(event_type);
CREATE INDEX idx_platform_events_external_ref ON platform_events(external_ref);

-- Reconciliations
CREATE TABLE IF NOT EXISTS reconciliations (
  id TEXT PRIMARY KEY,
  owner_id UUID NOT NULL,
  wallet_transaction_id TEXT NOT NULL REFERENCES wallet_transactions(id),
  platform_payout_event_id TEXT NOT NULL REFERENCES platform_events(id),
  status TEXT NOT NULL CHECK (status IN ('matched', 'needs_review', 'unmatched')),
  confidence NUMERIC(5, 4),
  explanation JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_reconciliations_owner ON reconciliations(owner_id);
CREATE INDEX idx_reconciliations_status ON reconciliations(status);

-- Reconciliation lines
CREATE TABLE IF NOT EXISTS reconciliation_lines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reconciliation_id TEXT NOT NULL REFERENCES reconciliations(id) ON DELETE CASCADE,
  client_name TEXT,
  job_ref TEXT,
  gross_amount NUMERIC(15, 2) NOT NULL,
  fee_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  withholding_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  net_amount NUMERIC(15, 2) NOT NULL,
  currency TEXT NOT NULL
);

CREATE INDEX idx_reconciliation_lines_reconciliation ON reconciliation_lines(reconciliation_id);

-- Monthly statements
CREATE TABLE IF NOT EXISTS monthly_statements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL,
  month DATE NOT NULL,
  currency TEXT NOT NULL,
  totals JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(owner_id, month, currency)
);

CREATE INDEX idx_monthly_statements_owner ON monthly_statements(owner_id);
CREATE INDEX idx_monthly_statements_month ON monthly_statements(month);

-- Exports
CREATE TABLE IF NOT EXISTS exports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL,
  month DATE NOT NULL,
  export_type TEXT NOT NULL CHECK (export_type IN ('accountant_pack', 'journal_csv', 'statement_pdf')),
  storage_path TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_exports_owner ON exports(owner_id);

-- Subscriptions
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL UNIQUE,
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  status TEXT NOT NULL DEFAULT 'inactive',
  price_id TEXT,
  current_period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_subscriptions_owner ON subscriptions(owner_id);
CREATE INDEX idx_subscriptions_stripe_customer ON subscriptions(stripe_customer_id);
CREATE INDEX idx_subscriptions_stripe_subscription ON subscriptions(stripe_subscription_id);
