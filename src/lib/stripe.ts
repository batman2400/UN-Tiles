import Stripe from "stripe";

let stripeClient: Stripe | null = null;

function readStripeSecretKey(): string | null {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim().replace(/^["']|["']$/g, "");
  if (!secretKey || secretKey.startsWith("sk_test_your_") || !secretKey.startsWith("sk_")) {
    return null;
  }
  return secretKey;
}

export function isStripeTestMode(): boolean {
  const secretKey = readStripeSecretKey();
  if (!secretKey) {
    return process.env.NODE_ENV !== "production";
  }
  return secretKey.startsWith("sk_test_");
}

export function getStripeServerClient(): Stripe | null {
  const secretKey = readStripeSecretKey();
  if (!secretKey) {
    return null;
  }

  if (!stripeClient) {
    stripeClient = new Stripe(secretKey, {
      typescript: true,
      appInfo: {
        name: "UN Tiles Luxury Portal",
        version: "1.0.0",
      },
    });
  }

  return stripeClient;
}
