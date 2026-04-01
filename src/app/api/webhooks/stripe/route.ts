import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/server/stripe";
import { db } from "@/server/db";
import { donations, churches } from "@/server/db/schema";
import { eq } from "drizzle-orm";
import type Stripe from "stripe";

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header" },
      { status: 400 }
    );
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("Webhook signature verification failed:", message);
    return NextResponse.json(
      { error: `Webhook Error: ${message}` },
      { status: 400 }
    );
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutCompleted(session);
        break;
      }

      case "payment_intent.succeeded": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        await handlePaymentSucceeded(paymentIntent);
        break;
      }

      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        await handlePaymentFailed(paymentIntent);
        break;
      }

      case "account.updated": {
        const account = event.data.object as Stripe.Account;
        await handleAccountUpdated(account);
        break;
      }

      default:
        // Unhandled event type — log but don't error
        console.log(`Unhandled event type: ${event.type}`);
    }
  } catch (err) {
    console.error(`Error processing webhook ${event.type}:`, err);
    return NextResponse.json(
      { error: "Webhook handler failed" },
      { status: 500 }
    );
  }

  return NextResponse.json({ received: true });
}

/**
 * When a Checkout Session completes, record the donation.
 */
async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const metadata = session.metadata;
  if (!metadata?.churchId || !metadata?.fundId) {
    console.log("Checkout session missing required metadata, skipping");
    return;
  }

  // Only record if payment was successful
  if (session.payment_status !== "paid") {
    return;
  }

  const amountCents = session.amount_total ?? 0;

  await db.insert(donations).values({
    churchId: metadata.churchId,
    donorId: metadata.donorId ?? null,
    fundId: metadata.fundId,
    amount: amountCents,
    currency: session.currency ?? "usd",
    method: "card",
    status: "succeeded",
    stripePaymentIntentId:
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id ?? null,
    isAnonymous: false,
    donatedAt: new Date(),
  });
}

/**
 * Update donation status when a PaymentIntent succeeds.
 */
async function handlePaymentSucceeded(paymentIntent: Stripe.PaymentIntent) {
  if (!paymentIntent.id) return;

  await db
    .update(donations)
    .set({
      status: "succeeded",
      stripeChargeId: paymentIntent.latest_charge
        ? String(paymentIntent.latest_charge)
        : null,
      updatedAt: new Date(),
    })
    .where(eq(donations.stripePaymentIntentId, paymentIntent.id));
}

/**
 * Update donation status when a PaymentIntent fails.
 */
async function handlePaymentFailed(paymentIntent: Stripe.PaymentIntent) {
  if (!paymentIntent.id) return;

  await db
    .update(donations)
    .set({
      status: "failed",
      updatedAt: new Date(),
    })
    .where(eq(donations.stripePaymentIntentId, paymentIntent.id));
}

/**
 * When a connected account updates (e.g., completes onboarding),
 * update the church's Stripe status.
 */
async function handleAccountUpdated(account: Stripe.Account) {
  if (account.charges_enabled && account.details_submitted) {
    await db
      .update(churches)
      .set({
        stripeOnboardingComplete: true,
        updatedAt: new Date(),
      })
      .where(eq(churches.stripeAccountId, account.id));
  }
}
