import Stripe from 'stripe';

// Only initialize on server side with key present
const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

export const stripe = stripeSecretKey
  ? new Stripe(stripeSecretKey, {
      apiVersion: '2025-12-15.clover',
      typescript: true,
    })
  : null;

export const proPriceId = process.env.NEXT_PUBLIC_STRIPE_PRO_PRICE_ID || null;
export const proAnnualPriceId = process.env.NEXT_PUBLIC_STRIPE_PRO_ANNUAL_PRICE_ID || null;

export function isStripeConfigured(): boolean {
  return stripe !== null && proPriceId !== null;
}

export function getPublishableKey(): string | null {
  return process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || null;
}
