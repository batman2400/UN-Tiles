import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { parseCheckoutItems, priceCartItems } from "@/lib/checkoutCart";
import { getStripeServerClient, isStripeTestMode } from "@/lib/stripe";
import { checkRateLimit } from "@/lib/rate-limit";

function getStripeErrorCode(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }
  return "";
}

function isCurrencyUnsupported(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  return message.includes("currency") || message.includes("not supported");
}

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, 10, 60 * 1000, "stripe-intent");
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many payment initialization attempts. Please wait a moment before trying again." },
      {
        status: 429,
        headers: {
          "Retry-After": Math.ceil(rateLimit.resetMs / 1000).toString(),
        },
      }
    );
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required to initiate online card checkout." },
        { status: 401 }
      );
    }

    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json(
        { error: "Checkout is temporarily unavailable. Please try again shortly." },
        { status: 503 }
      );
    }

    const stripe = getStripeServerClient();
    if (!stripe) {
      return NextResponse.json(
        {
          error: "Online card payment is currently unavailable. Please choose Cash on Delivery or Showroom Pickup.",
          notConfigured: true,
        },
        { status: 503 }
      );
    }

    const body = await request.json().catch(() => null);
    const items = parseCheckoutItems(body?.items);
    if (!items) {
      return NextResponse.json(
        { error: "Invalid cart payload. Add items to cart before proceeding." },
        { status: 400 }
      );
    }

    const priced = await priceCartItems(supabase, items);
    if (!priced.ok) {
      return NextResponse.json({ error: priced.error }, { status: priced.status });
    }

    const testMode = isStripeTestMode();

    try {
      const paymentIntent = await stripe.paymentIntents.create({
        amount: priced.cart.stripeAmount,
        currency: "lkr",
        automatic_payment_methods: {
          enabled: true,
        },
        description: `UN Tiles Architectural Order for ${user.email}`,
        receipt_email: user.email ?? undefined,
        metadata: {
          userId: user.id,
          userEmail: user.email || "",
          itemsSummary: priced.cart.itemSummaries.join(", ").slice(0, 450),
          totalAmountLKR: String(priced.cart.totalLKR),
          cartFingerprint: priced.cart.fingerprint,
          environment: testMode ? "stripe_test_mode" : "stripe_live_mode",
        },
      });

      return NextResponse.json({
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
        amountLKR: priced.cart.totalLKR,
        testMode,
      });
    } catch (createError: unknown) {
      console.error("Stripe PaymentIntent creation error:", createError);
      const code = getStripeErrorCode(createError);
      if (code === "amount_too_large") {
        return NextResponse.json(
          {
            error:
              "Order total exceeds the online card transaction limit (LKR 999,999). Please choose Cash on Delivery or Showroom Pickup for bulk architectural orders.",
          },
          { status: 400 }
        );
      }
      if (code === "amount_too_small") {
        return NextResponse.json(
          { error: "Order total is below the minimum card transaction amount." },
          { status: 400 }
        );
      }
      if (isCurrencyUnsupported(createError)) {
        return NextResponse.json(
          {
            error: "This Stripe account does not have LKR enabled. Enable LKR in the Stripe Dashboard and try again.",
          },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { error: "Failed to initialize Stripe payment. Please try again." },
        { status: 500 }
      );
    }
  } catch (err: unknown) {
    console.error("Stripe PaymentIntent route error:", err);
    return NextResponse.json(
      { error: "Failed to initialize Stripe payment. Please try again." },
      { status: 500 }
    );
  }
}
