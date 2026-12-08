import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { CATALOG_CACHE_TAG } from "@/data/products";
import { priceCartItems } from "@/lib/checkoutCart";
import { getStripeServerClient, isStripeTestMode } from "@/lib/stripe";
import { checkRateLimit } from "@/lib/rate-limit";
import { isDeliveryMethod } from "@/lib/address";
import {
  defaultPaymentMethod,
  parseCheckoutBody,
  PAYMENT_INTENT_ID_RE,
  STRIPE_PAYMENT_METHODS,
} from "@/lib/checkoutValidation";

interface ProcessCheckoutResult {
  order_id: string;
  total: number;
  payment_status?: string;
  payment_method?: string;
}

function isProcessCheckoutResult(value: unknown): value is ProcessCheckoutResult {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.order_id === "string" && candidate.order_id.length > 0;
}

function isDuplicatePaymentIntentError(message: string): boolean {
  const lower = message.toLowerCase();
  return lower.includes("already been used") || lower.includes("orders_unique_payment_txn_idx");
}

function checkoutErrorResponse(message: string, refundedNote?: string): NextResponse {
  const lower = message.toLowerCase();
  const suffix = refundedNote ? ` ${refundedNote}` : "";

  if (lower.includes("authentication required")) {
    return NextResponse.json({ error: message }, { status: 401 });
  }
  if (lower.includes("insufficient stock")) {
    return NextResponse.json({ error: `${message}${suffix}` }, { status: 409 });
  }
  if (isDuplicatePaymentIntentError(message)) {
    return NextResponse.json(
      { error: "This Stripe payment has already been used for an order." },
      { status: 409 }
    );
  }
  if (lower.includes("not found")) {
    return NextResponse.json({ error: `${message}${suffix}` }, { status: 404 });
  }
  if (lower.includes("could not find the function") || lower.includes("schema cache")) {
    return NextResponse.json(
      { error: `Checkout is temporarily unavailable. Please try again shortly.${suffix}` },
      { status: 503 }
    );
  }
  if (lower.includes("duplicate key") || lower.includes("unique constraint")) {
    return NextResponse.json(
      { error: `Checkout could not complete. Please try again.${suffix}` },
      { status: 409 }
    );
  }
  if (lower.includes("delivery address")) {
    return NextResponse.json({ error: `${message}${suffix}` }, { status: 400 });
  }
  if (lower.includes("invalid") || lower.includes("cart is empty")) {
    return NextResponse.json({ error: `${message}${suffix}` }, { status: 400 });
  }

  return NextResponse.json(
    { error: `Checkout failed. Please try again.${suffix}` },
    { status: 500 }
  );
}

async function tryAutoRefundPaymentIntent(
  stripe: NonNullable<ReturnType<typeof getStripeServerClient>>,
  paymentIntentId: string
): Promise<string> {
  try {
    await stripe.refunds.create(
      { payment_intent: paymentIntentId, reason: "requested_by_customer" },
      { idempotencyKey: `auto-refund-${paymentIntentId}` }
    );
    return "Your card charge has been automatically refunded.";
  } catch (refundErr) {
    console.error(`[checkout] Auto-refund failed for ${paymentIntentId}:`, refundErr);
    return "Please contact support with your payment reference if a charge appears on your statement.";
  }
}

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, 10, 60 * 1000, "checkout");
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many checkout attempts. Please wait a moment before trying again." },
      {
        status: 429,
        headers: {
          "Retry-After": Math.ceil(rateLimit.resetMs / 1000).toString(),
        },
      }
    );
  }

  try {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json(
        { error: "Checkout is temporarily unavailable. Please try again shortly." },
        { status: 503 }
      );
    }

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required. Please log in to complete your purchase." },
        { status: 401 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const parsedBody = parseCheckoutBody(rawBody);
    if (!parsedBody) {
      return NextResponse.json(
        {
          error:
            "Invalid cart, payment, or delivery selection. Delivery requires a saved delivery address.",
        },
        { status: 400 }
      );
    }

    const testMode = isStripeTestMode();
    const mappedItems = parsedBody.items;
    const isDelivery = isDeliveryMethod(parsedBody.deliveryMethod);
    const requestedMethod =
      parsedBody.paymentMethod || defaultPaymentMethod(parsedBody.deliveryMethod, testMode);
    const isStripeCheckout = STRIPE_PAYMENT_METHODS.has(requestedMethod);

    let paymentMethod = requestedMethod;
    let paymentStatus = "Pending";
    let paymentDetails: Record<string, unknown> = {};
    let verifiedStripeClient: ReturnType<typeof getStripeServerClient> = null;
    let verifiedPaymentIntentId: string | null = null;

    const adminClient = createAdminClient();

    if (isStripeCheckout) {
      const stripe = getStripeServerClient();
      if (!stripe) {
        return NextResponse.json(
          { error: "Online payment is currently unavailable." },
          { status: 503 }
        );
      }
      verifiedStripeClient = stripe;

      if (!parsedBody.paymentIntentId || !PAYMENT_INTENT_ID_RE.test(parsedBody.paymentIntentId)) {
        return NextResponse.json(
          { error: "A completed Stripe payment is required to place this order." },
          { status: 400 }
        );
      }

      let paymentIntent;
      try {
        paymentIntent = await stripe.paymentIntents.retrieve(parsedBody.paymentIntentId);
      } catch (retrieveError) {
        console.error("Stripe PaymentIntent retrieve failed:", retrieveError);
        return NextResponse.json(
          { error: "Could not verify Stripe payment. Please try again." },
          { status: 502 }
        );
      }

      if (paymentIntent.status !== "succeeded") {
        return NextResponse.json(
          { error: "Stripe payment has not completed. Please authorize the card again." },
          { status: 402 }
        );
      }

      if (paymentIntent.metadata.userId !== user.id) {
        return NextResponse.json(
          { error: "This Stripe payment does not belong to the signed-in account." },
          { status: 403 }
        );
      }

      if (paymentIntent.currency !== "lkr") {
        const refundNote = await tryAutoRefundPaymentIntent(stripe, paymentIntent.id);
        return NextResponse.json(
          { error: `Stripe payment currency does not match this order. ${refundNote}` },
          { status: 400 }
        );
      }

      // Check if this PaymentIntent was already recorded before attempting any refund
      const { data: existingOrder } = await adminClient
        .from("orders")
        .select("id")
        .contains("payment_details", { transaction_id: paymentIntent.id })
        .maybeSingle();

      if (existingOrder?.id) {
        return NextResponse.json(
          { error: "This Stripe payment has already been used for an order." },
          { status: 409 }
        );
      }

      const priced = await priceCartItems(supabase, mappedItems);
      if (!priced.ok) {
        const refundNote = await tryAutoRefundPaymentIntent(stripe, paymentIntent.id);
        return NextResponse.json(
          { error: `${priced.error} ${refundNote}` },
          { status: priced.status }
        );
      }

      if (paymentIntent.amount !== priced.cart.stripeAmount) {
        const refundNote = await tryAutoRefundPaymentIntent(stripe, paymentIntent.id);
        return NextResponse.json(
          {
            error: `Tile pricing changed while payment was processing. ${refundNote}`,
          },
          { status: 400 }
        );
      }

      if (
        !paymentIntent.metadata.cartFingerprint ||
        paymentIntent.metadata.cartFingerprint !== priced.cart.fingerprint
      ) {
        const refundNote = await tryAutoRefundPaymentIntent(stripe, paymentIntent.id);
        return NextResponse.json(
          { error: `Your cart changed after payment started. ${refundNote}` },
          { status: 409 }
        );
      }

      verifiedPaymentIntentId = paymentIntent.id;
      paymentMethod = testMode ? "Stripe (Test Mode)" : "Stripe";
      paymentStatus = "Paid";
      paymentDetails = {
        transaction_id: paymentIntent.id,
        auth_code: `STRIPE-${paymentIntent.id.slice(-6).toUpperCase()}`,
        payment_channel: "card",
        currency: "LKR",
        amount: priced.cart.totalLKR,
        paid_at: new Date(paymentIntent.created * 1000).toISOString(),
        environment: testMode ? "stripe_test_mode" : "stripe_live_mode",
      };
    } else {
      paymentStatus = "Pending";
      paymentDetails = {};
    }

    const { data, error } = await adminClient.rpc("process_checkout_v2", {
      p_user_id: user.id,
      p_items: mappedItems,
      p_delivery_method: parsedBody.deliveryMethod,
      p_address_id: isDelivery ? parsedBody.addressId : null,
      p_payment_method: paymentMethod,
      p_payment_status: paymentStatus,
      p_payment_details: paymentDetails,
    });

    if (error) {
      console.error("Checkout RPC error:", error);
      const errMessage = error.message || "Checkout failed.";
      let refundNote: string | undefined;
      if (
        verifiedStripeClient &&
        verifiedPaymentIntentId &&
        !isDuplicatePaymentIntentError(errMessage)
      ) {
        refundNote = await tryAutoRefundPaymentIntent(verifiedStripeClient, verifiedPaymentIntentId);
      }
      return checkoutErrorResponse(errMessage, refundNote);
    }

    if (!isProcessCheckoutResult(data)) {
      console.error("Checkout RPC returned unexpected payload:", data);
      let refundNote = "";
      if (verifiedStripeClient && verifiedPaymentIntentId) {
        refundNote = ` ${await tryAutoRefundPaymentIntent(verifiedStripeClient, verifiedPaymentIntentId)}`;
      }
      return NextResponse.json(
        { error: `An error occurred during order creation.${refundNote}` },
        { status: 500 }
      );
    }

    revalidateTag(CATALOG_CACHE_TAG, { expire: 0 });
    revalidatePath("/");
    revalidatePath("/collections");
    revalidatePath("/collections/[id]", "page");
    revalidatePath("/collections/category/[slug]", "page");
    revalidatePath("/tile-prices-sri-lanka");
    revalidatePath("/llms-full.txt");
    revalidatePath("/planner");
    revalidatePath("/admin");
    revalidatePath("/admin/orders");
    revalidatePath("/admin/inventory");
    revalidatePath("/profile");

    return NextResponse.json({
      success: true,
      order_id: data.order_id,
      payment_status: data.payment_status || paymentStatus,
      payment_method: data.payment_method || paymentMethod,
    });
  } catch (error) {
    console.error("Unexpected checkout error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred. Please try again." },
      { status: 500 }
    );
  }
}
