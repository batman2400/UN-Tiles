"use server";

import { z } from "zod";
import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { CATALOG_CACHE_TAG } from "@/data/products";
import { refundPaidOrder } from "@/lib/orderRefund";

const cancelOrderSchema = z.object({
  orderId: z.string().trim().min(1, "Order ID is required"),
  reason: z.string().trim().max(500, "Reason must be under 500 characters").optional(),
});

export interface CancelOrderResult {
  success: boolean;
  orderId?: string;
  paymentStatus?: string;
  statusDescription?: string;
  statusHistory?: Array<{
    status: string;
    description?: string | null;
    timestamp: string;
    updated_by?: string | null;
  }>;
  statusUpdatedAt?: string;
  error?: string;
}

export async function cancelCustomerOrder(rawInput: {
  orderId: string;
  reason?: string;
}): Promise<CancelOrderResult> {
  const parsed = cancelOrderSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid input",
    };
  }

  const { orderId, reason } = parsed.data;
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "You must be logged in to cancel an order.",
    };
  }

  const { data: existingOrder, error: fetchErr } = await supabase
    .from("orders")
    .select("payment_status, payment_details")
    .eq("id", orderId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchErr) {
    console.error("[cancelCustomerOrder] Failed to fetch order payment status:", fetchErr);
    return {
      success: false,
      error: "Could not verify order payment state before cancelling. Please try again.",
    };
  }

  const { data, error } = await supabase.rpc("cancel_customer_order", {
    p_order_id: orderId,
    p_reason: reason || null,
  });

  if (error) {
    return {
      success: false,
      error: error.message || "Failed to cancel order.",
    };
  }

  let nextPaymentStatus: string | undefined;
  const wasPaid =
    existingOrder?.payment_status === "Paid" || data?.payment_status === "Paid";

  if (wasPaid) {
    try {
      const refundOutcome = await refundPaidOrder(
        orderId,
        (existingOrder?.payment_details ?? data?.payment_details) as Record<string, unknown> | null
      );
      nextPaymentStatus = refundOutcome.paymentStatus;
    } catch (refundErr) {
      console.error(`[cancelCustomerOrder] Refund helper failed for ${orderId}:`, refundErr);
      nextPaymentStatus = "Refund Pending";
    }
  }

  try {
    updateTag(CATALOG_CACHE_TAG);
    revalidatePath("/");
    revalidatePath("/collections");
    revalidatePath("/collections/[id]", "page");
    revalidatePath("/collections/category/[slug]", "page");
    revalidatePath("/tile-prices-sri-lanka");
    revalidatePath("/llms-full.txt");
    revalidatePath("/planner");
    revalidatePath("/profile");
    revalidatePath("/admin");
    revalidatePath("/admin/orders");
    revalidatePath("/admin/inventory");
  } catch (err) {
    console.error("Failed to revalidate paths after cancellation:", err);
  }

  return {
    success: true,
    orderId: data?.order_id || orderId,
    paymentStatus: nextPaymentStatus,
    statusDescription: data?.status_description,
    statusHistory: data?.status_history,
    statusUpdatedAt: data?.status_updated_at,
  };
}
