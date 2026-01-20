# Remote Expense Tracker

A lightweight payout reconciliation & profitability tool for cross-border freelancers that explains "gross to net" deposits and generates accountant-ready monthly statements and exports.

## Features

- **Anonymous Mode**: Use the app without signing up for 3-5 minutes of real engagement
- **Sample Data**: One-click sample dataset for immediate exploration
- **CSV Import**: Bring your own wallet and platform transaction data
- **Reconciliation Engine**: Automatic matching of wallet deposits with platform payouts
- **Gross-to-Net Breakdown**: Clear explanation of fees, withholdings, and deductions
- **Monthly Statements**: Summary by client with export capabilities
- **Google OAuth**: Sign in with Google to save and sync your data
- **Pro Features**: Full history, CSV/PDF exports, cloud sync (subscription required)

## File Structure

```
src/
  app/
    layout.tsx              # Root layout with header and AuthProvider
    page.tsx                # Landing page with Try it now
    app/
      page.tsx              # Core app experience with stepper
      statement/
        page.tsx            # Monthly statement page
    pricing/
      page.tsx              # Pricing page (Free vs Pro)
    auth/
      callback/
        route.ts            # OAuth callback handler
    api/
      session/
        validate/
          route.ts          # Validate shared auth token
      sync/
        route.ts            # Sync localStorage data to cloud
      stripe/
        checkout/
          route.ts          # Create Stripe checkout session
        portal/
          route.ts          # Create Stripe customer portal
        webhook/
          route.ts          # Handle Stripe webhooks
  components/
    GoogleAuth.tsx          # Google sign in/out button
    SampleDataButton.tsx    # Load sample data button
    ImportCsv.tsx           # CSV import component
    PayoutDetailDrawer.tsx  # Payout breakdown drawer
    PaywallModal.tsx        # Upgrade to Pro modal
    SyncPrompt.tsx          # Cloud sync prompt modal
    ui/
      Button.tsx            # Button component
      Modal.tsx             # Modal component
  contexts/
    AuthContext.tsx         # Auth state context provider
  lib/
    sharedSupabase.ts       # Shared auth Supabase client
    appDb.ts                # App database client (service role)
    authServer.ts           # Server-side token validation
    storage.ts              # localStorage helpers
    sampleData.ts           # Sample data generator
    reconcile.ts            # Reconciliation engine
    stripe.ts               # Stripe client helpers
supabase/
  migrations/
    0001_schema.sql         # Database schema
    0002_rls.sql            # Row level security
```

## Database Schema

```sql
-- Profiles (linked to shared auth user)
profiles (id, owner_id, email, created_at, updated_at)

-- Sources (wallet or platform)
sources (id, owner_id, type, name, created_at)

-- Wallet transactions
wallet_transactions (id, owner_id, source_id, occurred_at, currency, amount, description, external_ref, raw)

-- Platform events (earnings, fees, withholdings, refunds, payouts)
platform_events (id, owner_id, source_id, occurred_at, event_type, client_name, job_ref, currency, amount, description, external_ref, raw)

-- Reconciliations
reconciliations (id, owner_id, wallet_transaction_id, platform_payout_event_id, status, confidence, explanation, created_at)

-- Reconciliation line items
reconciliation_lines (id, reconciliation_id, client_name, job_ref, gross_amount, fee_amount, withholding_amount, net_amount, currency)

-- Monthly statements
monthly_statements (id, owner_id, month, currency, totals, created_at)

-- Exports
exports (id, owner_id, month, export_type, storage_path, status, created_at)

-- Subscriptions
subscriptions (id, owner_id, stripe_customer_id, stripe_subscription_id, status, price_id, current_period_end, created_at, updated_at)
```

## API Routes

| Route | Method | Description |
|-------|--------|-------------|
| /api/session/validate | POST | Validate shared auth token, returns user info |
| /api/sync | POST | Migrate localStorage data to cloud for authenticated user |
| /api/stripe/checkout | POST | Create Stripe checkout session for Pro subscription |
| /api/stripe/portal | POST | Create Stripe customer portal session |
| /api/stripe/webhook | POST | Handle Stripe webhook events |

## UI Pages

| Page | Description |
|------|-------------|
| / | Landing page with hero, features, and Try it now button |
| /app | Core app experience with data import, reconciliation, and results |
| /app/statement | Monthly statement with client breakdown and exports |
| /pricing | Free vs Pro comparison with upgrade option |

## Environment Variables

### Required (Linked from Vercel team)

```
NEXT_PUBLIC_SUPABASE_URL     # App database URL
NEXT_PUBLIC_SUPABASE_ANON_KEY # App database anon key
SUPABASE_SERVICE_ROLE_KEY    # App database service role key (server-only)
STRIPE_SECRET_KEY            # Stripe secret key (server-only)
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY # Stripe publishable key
STRIPE_WEBHOOK_SECRET        # Stripe webhook secret (server-only)
```

### Project-specific

```
NEXT_PUBLIC_APP_URL=https://remote-expense-tracker.vercel.app
```

### Optional (Pro billing)

```
NEXT_PUBLIC_STRIPE_PRO_PRICE_ID       # Stripe price ID for Pro monthly
NEXT_PUBLIC_STRIPE_PRO_ANNUAL_PRICE_ID # Stripe price ID for Pro annual (optional)
```

Note: Auth uses hardcoded shared Supabase instance (no env vars needed for auth).

## Local Development

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Run linting
npm run lint
```

## Deployment

This project is deployed on Vercel. Environment variables are linked from the Vercel team configuration.

```bash
# Deploy to Vercel
npx vercel --prod
```

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Database**: Supabase (PostgreSQL)
- **Auth**: Supabase Auth (Google OAuth)
- **Payments**: Stripe
- **Hosting**: Vercel
