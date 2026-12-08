import { createAdminClient } from "@/utils/supabase/admin";
import { getStripeServerClient } from "@/lib/stripe";

export type RefundOutcome = "Refunded" | "Refund Pending";

export interface RefundDeps {
  createAdminClient: typeof createAdminClient;
  getStripeServerClient: typeof getStripeServerClient;
}

const defaultDeps: RefundDeps = {
  createAdminClient,
  getStripeServerClient,
};

/**
 * Issues an idempotent Stripe refund for a paid order and persists the
 * resulting payment_status ("Refunded" or "Refund Pending") via service_role.
 * Never returns "Refunded" if the database update fails or refund is still pending.
 */
export async function refundPaidOrder(
  orderId: string,
  paymentDetails: Record<string, unknown> | null | undefined,
  deps: RefundDeps = defaultDeps
): Promise<{ paymentStatus: RefundOutcome; dbError?: string }> {
  const existing = paymentDetails ?? {};
  const txnId =
    typeof existing.transaction_id === "string" ? existing.transaction_id : null;

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = deps.createAdminClient();
  } catch (adminErr) {
    console.error(`[refundPaidOrder] Admin client unavailable for ${orderId}:`, adminErr);
    return {
      paymentStatus: "Refund Pending",
      dbError: adminErr instanceof Error ? adminErr.message : "Admin client unavailable",
    };
  }

  if (txnId && txnId.startsWith("pi_")) {
    const stripe = deps.getStripeServerClient();
    if (stripe) {
      try {
        const refund = await stripe.refunds.create(
          { payment_intent: txnId },
          { idempotencyKey: `refund-${orderId}` }
        );

        const nextStatus: RefundOutcome =
          refund.status === "succeeded" ? "Refunded" : "Refund Pending";

        const nextDetails = {
          ...existing,
          refund_id: refund.id,
          refund_status: refund.status,
          refunded_at: new Date().toISOString(),
        };

        const { data: updatedRows, error: dbErr } = await admin
          .from("orders")
          .update({ payment_status: nextStatus, payment_details: nextDetails })
          .eq("id", orderId)
          .eq("payment_status", "Paid")
          .select("id");

        if (dbErr || !updatedRows || updatedRows.length === 0) {
          console.error(
            `[refundPaidOrder] Stripe refund ${refund.status} for ${orderId}, but DB update failed:`,
            dbErr
          );
          if (nextStatus === "Refunded") {
            await admin
              .from("orders")
              .update({ payment_status: "Refund Pending" })
              .eq("id", orderId)
              .eq("payment_status", "Paid");
          }
          return {
            paymentStatus: "Refund Pending",
            dbError: dbErr?.message || "Order payment_status row not updated",
          };
        }

        return { paymentStatus: nextStatus };
      } catch (refundErr) {
        console.error(`[refundPaidOrder] Stripe refund failed for ${orderId}:`, refundErr);
      }
    }
  }

  const { error: pendingErr } = await admin
    .from("orders")
    .update({ payment_status: "Refund Pending" })
    .eq("id", orderId)
    .eq("payment_status", "Paid");

  if (pendingErr) {
    console.error(`[refundPaidOrder] Failed to mark Refund Pending for ${orderId}:`, pendingErr);
    return { paymentStatus: "Refund Pending", dbError: pendingErr.message };
  }

  return { paymentStatus: "Refund Pending" };
}
