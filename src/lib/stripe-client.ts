import { loadStripe, Stripe as StripeClientInstance } from "@stripe/stripe-js";

let stripePromise: Promise<StripeClientInstance | null> | null = null;

function readPublishableKey(): string | null {
  const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
    ?.trim()
    .replace(/^["']|["']$/g, "");

  if (!publishableKey || publishableKey.startsWith("pk_test_your_") || !publishableKey.startsWith("pk_")) {
    return null;
  }
  return publishableKey;
}

export function isStripeClientTestMode(): boolean {
  const key = readPublishableKey();
  if (!key) return process.env.NODE_ENV !== "production";
  return key.startsWith("pk_test_");
}

export function getStripeClient(): Promise<StripeClientInstance | null> | null {
  const publishableKey = readPublishableKey();
  if (!publishableKey) {
    return null;
  }

  if (!stripePromise) {
    stripePromise = loadStripe(publishableKey, {
      developerTools: {
        assistant: { enabled: false },
      },
    });
  }

  return stripePromise;
}
