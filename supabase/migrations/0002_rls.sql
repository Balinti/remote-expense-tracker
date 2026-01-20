-- Row Level Security Policies
-- Since we use a shared auth instance, we enforce ownership via server-side
-- API routes with service role. Client-side access is blocked.

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE reconciliations ENABLE ROW LEVEL SECURITY;
ALTER TABLE reconciliation_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE monthly_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE exports ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

-- Deny all client access - all access goes through service role in API routes
-- These policies block direct client access since they're false by default

-- No policies created = no access for anon/authenticated roles
-- Service role bypasses RLS entirely

-- If you need to add policies for specific use cases, add them here:
-- Example (NOT enabled - just for reference):
-- CREATE POLICY "Users can view own profiles" ON profiles
--   FOR SELECT USING (owner_id = auth.uid());
