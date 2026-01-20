'use client';

import { useState } from 'react';
import Link from 'next/link';
import Button from '@/components/ui/Button';
import { useAuth } from '@/contexts/AuthContext';

export default function PricingPage() {
  const { user, signIn, getToken } = useAuth();
  const [loading, setLoading] = useState(false);

  // Check if Stripe is configured
  const stripeConfigured = typeof process !== 'undefined' &&
    process.env.NEXT_PUBLIC_STRIPE_PRO_PRICE_ID;

  const handleUpgrade = async () => {
    if (!user) {
      await signIn();
      return;
    }

    setLoading(true);
    try {
      const token = await getToken();
      const response = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const { url } = await response.json();
        window.location.href = url;
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to start checkout');
      }
    } catch (error) {
      console.error('Checkout error:', error);
    } finally {
      setLoading(false);
    }
  };

  const plans = [
    {
      name: 'Free',
      price: '$0',
      period: 'forever',
      description: 'Perfect for getting started',
      features: [
        'Last 30 days of data',
        'In-app reconciliation views',
        'Sample data exploration',
        'Basic CSV preview',
        'Local data storage',
      ],
      limitations: [
        'No cloud sync',
        'Limited exports',
        'No PDF statements',
      ],
      cta: 'Get Started',
      ctaLink: '/app',
      highlighted: false,
    },
    {
      name: 'Pro',
      price: '$9',
      period: 'per month',
      description: 'For active freelancers',
      features: [
        'Full transaction history',
        'Unlimited reconciliations',
        'Cloud sync across devices',
        'Full CSV exports',
        'PDF monthly statements',
        'Accountant-ready reports',
        'Priority support',
      ],
      limitations: [],
      cta: 'Upgrade to Pro',
      ctaAction: handleUpgrade,
      highlighted: true,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          Simple, Transparent Pricing
        </h1>
        <p className="text-xl text-gray-600 max-w-2xl mx-auto">
          Start free and upgrade when you need more. No hidden fees.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
        {plans.map((plan) => (
          <div
            key={plan.name}
            className={`bg-white rounded-2xl shadow-sm border-2 p-8 ${
              plan.highlighted ? 'border-blue-500 ring-2 ring-blue-100' : 'border-gray-200'
            }`}
          >
            {plan.highlighted && (
              <span className="inline-block px-3 py-1 text-xs font-medium text-blue-700 bg-blue-100 rounded-full mb-4">
                Most Popular
              </span>
            )}
            <h2 className="text-2xl font-bold text-gray-900">{plan.name}</h2>
            <p className="text-gray-600 mt-2">{plan.description}</p>

            <div className="mt-6">
              <span className="text-4xl font-bold text-gray-900">{plan.price}</span>
              <span className="text-gray-500 ml-2">{plan.period}</span>
            </div>

            <ul className="mt-8 space-y-4">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-gray-700">{feature}</span>
                </li>
              ))}
              {plan.limitations.map((limitation) => (
                <li key={limitation} className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-gray-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  <span className="text-gray-400">{limitation}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8">
              {plan.ctaLink ? (
                <Link href={plan.ctaLink}>
                  <Button
                    variant={plan.highlighted ? 'primary' : 'outline'}
                    size="lg"
                    className="w-full"
                  >
                    {plan.cta}
                  </Button>
                </Link>
              ) : stripeConfigured ? (
                <Button
                  variant={plan.highlighted ? 'primary' : 'outline'}
                  size="lg"
                  className="w-full"
                  onClick={plan.ctaAction}
                  disabled={loading}
                >
                  {loading ? 'Loading...' : plan.cta}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full"
                  disabled
                >
                  Coming Soon
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* FAQ */}
      <div className="mt-20 max-w-3xl mx-auto">
        <h2 className="text-2xl font-bold text-gray-900 text-center mb-8">
          Frequently Asked Questions
        </h2>
        <div className="space-y-6">
          <div>
            <h3 className="font-semibold text-gray-900 mb-2">
              Can I try it without signing up?
            </h3>
            <p className="text-gray-600">
              Yes! You can use the app with sample data or import your own CSVs without
              creating an account. Sign in when you want to save your progress.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 mb-2">
              What payment methods do you accept?
            </h3>
            <p className="text-gray-600">
              We accept all major credit cards through Stripe. Your payment information
              is never stored on our servers.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 mb-2">
              Can I cancel anytime?
            </h3>
            <p className="text-gray-600">
              Yes, you can cancel your Pro subscription at any time. You will continue
              to have access until the end of your billing period.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 mb-2">
              Is my data secure?
            </h3>
            <p className="text-gray-600">
              Yes, we use industry-standard encryption and security practices.
              Your financial data is stored securely and never shared with third parties.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
