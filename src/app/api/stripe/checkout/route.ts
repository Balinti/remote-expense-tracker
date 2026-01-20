import { NextRequest, NextResponse } from 'next/server';
import { validateAuthToken, extractBearerToken } from '@/lib/authServer';
import { stripe, proPriceId, isStripeConfigured } from '@/lib/stripe';
import { appDbAdmin } from '@/lib/appDb';

export async function POST(request: NextRequest) {
  try {
    // Check if Stripe is configured
    if (!isStripeConfigured() || !stripe || !proPriceId) {
      return NextResponse.json(
        { error: 'Billing not configured' },
        { status: 503 }
      );
    }

    // Validate auth token
    const authHeader = request.headers.get('authorization');
    const token = extractBearerToken(authHeader);

    if (!token) {
      return NextResponse.json(
        { error: 'No authorization token provided' },
        { status: 401 }
      );
    }

    const user = await validateAuthToken(token);

    if (!user) {
      return NextResponse.json(
        { error: 'Invalid or expired token' },
        { status: 401 }
      );
    }

    // Check for existing customer
    let customerId: string | undefined;

    if (appDbAdmin) {
      const { data: subscription } = await appDbAdmin
        .from('subscriptions')
        .select('stripe_customer_id')
        .eq('owner_id', user.id)
        .single();

      if (subscription?.stripe_customer_id) {
        customerId = subscription.stripe_customer_id;
      }
    }

    // Create checkout session
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      customer: customerId,
      customer_email: customerId ? undefined : user.email,
      line_items: [
        {
          price: proPriceId,
          quantity: 1,
        },
      ],
      metadata: {
        app_name: 'remote-expense-tracker',
        user_id: user.id,
      },
      success_url: `${appUrl}/app?checkout=success`,
      cancel_url: `${appUrl}/pricing?checkout=cancelled`,
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error('Checkout error:', error);
    return NextResponse.json(
      { error: 'Failed to create checkout session' },
      { status: 500 }
    );
  }
}
