import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { appDbAdmin } from '@/lib/appDb';
import Stripe from 'stripe';

export async function POST(request: NextRequest) {
  try {
    if (!stripe) {
      console.log('Stripe not configured, ignoring webhook');
      return NextResponse.json({ received: true });
    }

    const body = await request.text();
    const signature = request.headers.get('stripe-signature');

    let event: Stripe.Event;

    // Verify signature if webhook secret is configured
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (webhookSecret && signature) {
      try {
        event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
      } catch (err) {
        console.error('Webhook signature verification failed:', err);
        return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
      }
    } else {
      // Parse without verification (development mode)
      event = JSON.parse(body) as Stripe.Event;
    }

    // Handle the event
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutCompleted(session);
        break;
      }
      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionUpdated(subscription);
        break;
      }
      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionDeleted(subscription);
        break;
      }
      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    // Always return 200 to prevent Stripe retries
    return NextResponse.json({ received: true, error: 'Handler error' });
  }
}

interface SubscriptionData {
  status: string;
  items: { data: Array<{ price: { id: string } }> };
  current_period_end: number;
  id: string;
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  if (!appDbAdmin) {
    console.error('App DB not configured');
    return;
  }

  const userId = session.metadata?.user_id;
  if (!userId) {
    console.error('No user_id in session metadata');
    return;
  }

  const subscriptionId = session.subscription as string;
  const customerId = session.customer as string;

  // Fetch subscription details
  if (!stripe) return;

  const subscriptionResponse = await stripe.subscriptions.retrieve(subscriptionId);
  const sub = subscriptionResponse as unknown as SubscriptionData;

  // Upsert subscription record
  const { error } = await appDbAdmin
    .from('subscriptions')
    .upsert({
      owner_id: userId,
      stripe_customer_id: customerId,
      stripe_subscription_id: subscriptionId,
      status: sub.status,
      price_id: sub.items.data[0]?.price.id,
      current_period_end: new Date(sub.current_period_end * 1000).toISOString(),
      updated_at: new Date().toISOString(),
    }, {
      onConflict: 'owner_id',
    });

  if (error) {
    console.error('Error saving subscription:', error);
  }
}

async function handleSubscriptionUpdated(subscription: Stripe.Subscription) {
  if (!appDbAdmin) {
    console.error('App DB not configured');
    return;
  }

  const sub = subscription as unknown as SubscriptionData;

  const { error } = await appDbAdmin
    .from('subscriptions')
    .update({
      status: sub.status,
      price_id: sub.items.data[0]?.price.id,
      current_period_end: new Date(sub.current_period_end * 1000).toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('stripe_subscription_id', sub.id);

  if (error) {
    console.error('Error updating subscription:', error);
  }
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  if (!appDbAdmin) {
    console.error('App DB not configured');
    return;
  }

  const sub = subscription as unknown as SubscriptionData;

  const { error } = await appDbAdmin
    .from('subscriptions')
    .update({
      status: 'canceled',
      updated_at: new Date().toISOString(),
    })
    .eq('stripe_subscription_id', sub.id);

  if (error) {
    console.error('Error updating deleted subscription:', error);
  }
}
