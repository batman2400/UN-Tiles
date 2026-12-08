import { isDeliveryMethod } from "@/lib/address";
import { parseCheckoutItems, type CheckoutLine } from "@/lib/checkoutCart";

export interface ParsedCheckoutBody {
  items: CheckoutLine[];
  deliveryMethod: string;
  addressId?: string | null;
  paymentMethod?: string;
  paymentIntentId?: string;
}

export const VALID_DELIVERY_METHODS = [
  "Cash on Delivery",
  "Pickup from Store",
  "Island-wide Delivery",
];

export const STRIPE_PAYMENT_METHODS = new Set(["Stripe (Test Mode)", "Stripe"]);
export const OFFLINE_PAYMENT_METHODS = new Set([
  "Cash on Delivery",
  "Pickup from Store",
  "Pay at Showroom",
]);
export const VALID_PAYMENT_METHODS = [...STRIPE_PAYMENT_METHODS, ...OFFLINE_PAYMENT_METHODS];

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const PAYMENT_INTENT_ID_RE = /^pi_[a-zA-Z0-9_]+$/;

export function defaultPaymentMethod(deliveryMethod: string, testMode = true): string {
  if (deliveryMethod === "Cash on Delivery") return "Cash on Delivery";
  if (deliveryMethod === "Island-wide Delivery") {
    return testMode ? "Stripe (Test Mode)" : "Stripe";
  }
  return "Pay at Showroom";
}

export function isValidDeliveryPaymentPair(
  deliveryMethod: string,
  paymentMethod: string
): boolean {
  if (deliveryMethod === "Island-wide Delivery") {
    return STRIPE_PAYMENT_METHODS.has(paymentMethod);
  }
  if (deliveryMethod === "Cash on Delivery") {
    return paymentMethod === "Cash on Delivery";
  }
  if (deliveryMethod === "Pickup from Store") {
    return (
      STRIPE_PAYMENT_METHODS.has(paymentMethod) ||
      paymentMethod === "Pickup from Store" ||
      paymentMethod === "Pay at Showroom"
    );
  }
  return false;
}

export function parseCheckoutBody(body: unknown): ParsedCheckoutBody | null {
  if (typeof body !== "object" || body === null) return null;
  const candidate = body as Record<string, unknown>;

  const items = parseCheckoutItems(candidate.items);
  if (!items) return null;

  if (
    typeof candidate.deliveryMethod !== "string" ||
    !VALID_DELIVERY_METHODS.includes(candidate.deliveryMethod)
  ) {
    return null;
  }

  if (isDeliveryMethod(candidate.deliveryMethod)) {
    if (typeof candidate.addressId !== "string" || !UUID_RE.test(candidate.addressId)) {
      return null;
    }
  }

  if (candidate.paymentMethod !== undefined) {
    if (
      typeof candidate.paymentMethod !== "string" ||
      !VALID_PAYMENT_METHODS.includes(candidate.paymentMethod)
    ) {
      return null;
    }
  }

  if (candidate.paymentIntentId !== undefined) {
    if (
      typeof candidate.paymentIntentId !== "string" ||
      !PAYMENT_INTENT_ID_RE.test(candidate.paymentIntentId)
    ) {
      return null;
    }
  }

  const effectivePaymentMethod =
    typeof candidate.paymentMethod === "string"
      ? candidate.paymentMethod
      : defaultPaymentMethod(candidate.deliveryMethod);

  if (!isValidDeliveryPaymentPair(candidate.deliveryMethod, effectivePaymentMethod)) {
    return null;
  }

  return {
    items,
    deliveryMethod: candidate.deliveryMethod,
    addressId: typeof candidate.addressId === "string" ? candidate.addressId : null,
    paymentMethod: typeof candidate.paymentMethod === "string" ? candidate.paymentMethod : undefined,
    paymentIntentId:
      typeof candidate.paymentIntentId === "string" ? candidate.paymentIntentId : undefined,
  };
}
