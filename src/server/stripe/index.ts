import Stripe from "stripe";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error("STRIPE_SECRET_KEY is not set");
}

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2026-03-25.dahlia",
  typescript: true,
});

/**
 * Create a Stripe Connect account for a church and return the
 * onboarding link. Uses Account Links (no client ID needed).
 */
export async function createConnectAccount(churchId: string) {
  const account = await stripe.accounts.create({
    type: "standard",
    metadata: { churchId },
  });

  return account;
}

/**
 * Generate an Account Link for Stripe Connect onboarding.
 */
export async function createAccountLink(
  stripeAccountId: string,
  returnUrl: string,
  refreshUrl: string
) {
  const accountLink = await stripe.accountLinks.create({
    account: stripeAccountId,
    return_url: returnUrl,
    refresh_url: refreshUrl,
    type: "account_onboarding",
  });

  return accountLink;
}

/**
 * Check if a connected account has completed onboarding.
 */
export async function getAccountStatus(stripeAccountId: string) {
  const account = await stripe.accounts.retrieve(stripeAccountId);

  return {
    chargesEnabled: account.charges_enabled,
    payoutsEnabled: account.payouts_enabled,
    detailsSubmitted: account.details_submitted,
    requirements: account.requirements,
  };
}

/**
 * Create a Stripe Checkout Session for a donation.
 * The church's connected account receives the funds minus our platform fee.
 */
export async function createDonationCheckout(params: {
  stripeAccountId: string;
  amountCents: number;
  currency?: string;
  donorEmail?: string;
  fundName: string;
  churchName: string;
  successUrl: string;
  cancelUrl: string;
  metadata: Record<string, string>;
}) {
  // Platform fee: $0.30 + 2.9%
  const platformFeeCents = Math.round(30 + params.amountCents * 0.029);

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        price_data: {
          currency: params.currency ?? "usd",
          product_data: {
            name: `Donation to ${params.churchName}`,
            description: `Fund: ${params.fundName}`,
          },
          unit_amount: params.amountCents,
        },
        quantity: 1,
      },
    ],
    payment_intent_data: {
      application_fee_amount: platformFeeCents,
      transfer_data: {
        destination: params.stripeAccountId,
      },
      metadata: params.metadata,
    },
    customer_email: params.donorEmail,
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    metadata: params.metadata,
  });

  return session;
}

/**
 * Format cents to a dollar string.
 */
export function formatCents(cents: number, currency = "usd"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(cents / 100);
}
