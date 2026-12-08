"use client";

import { FormEvent, useEffect, useState } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { cancelCustomerOrder } from "@/app/actions/orders";
import { useModalBehavior } from "@/hooks/useModalBehavior";
import { formatOrderDisplayId } from "@/lib/orderFormatting";

export interface OrderCancellationTarget {
  id: string;
  status: string;
  total: string;
  items: string;
  payment_status?: string | null;
}

const COMMON_REASONS = [
  "Ordered by mistake",
  "Need to change tile specifications or quantity",
  "Found an alternative tile or design solution",
  "Delivery timeframe does not meet project schedule",
  "Other reason",
];

export function CancelOrderModal({
  open,
  order,
  onClose,
  onCancelled,
}: {
  open: boolean;
  order: OrderCancellationTarget | null;
  onClose: () => void;
  onCancelled: (
    orderId: string,
    statusDescription?: string,
    statusHistory?: Array<{
      status: string;
      description?: string | null;
      timestamp: string;
      updated_by?: string | null;
    }>,
    statusUpdatedAt?: string,
    paymentStatus?: string
  ) => void;
}) {
  const [selectedReason, setSelectedReason] = useState(COMMON_REASONS[0]);
  const [customReason, setCustomReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedReason(COMMON_REASONS[0]);
      setCustomReason("");
      setError(null);
      setCancelling(false);
    }
  }, [open, order?.id]);

  useModalBehavior(open && Boolean(order), onClose, cancelling);

  if (!open || !order) return null;

  const displayOrderId = formatOrderDisplayId(order.id);
  const isPaid = order.payment_status === "Paid";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const trimmedCustom = customReason.trim();
    if (selectedReason === "Other reason" && !trimmedCustom) {
      setError("Please enter a brief explanation for cancelling your order.");
      return;
    }

    const finalReason =
      selectedReason === "Other reason"
        ? trimmedCustom
        : trimmedCustom
        ? `${selectedReason}: ${trimmedCustom}`
        : selectedReason;

    setCancelling(true);
    setError(null);

    try {
      const result = await cancelCustomerOrder({
        orderId: order.id,
        reason: finalReason,
      });

      if (!result.success) {
        setError(result.error || "Could not cancel the order. Please contact support.");
        return;
      }

      onCancelled(
        order.id,
        result.statusDescription || finalReason,
        result.statusHistory,
        result.statusUpdatedAt,
        result.paymentStatus
      );
      onClose();
    } catch {
      setError("Network or server error while cancelling. Please try again.");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[230] animate-in fade-in duration-200"
        onClick={cancelling ? undefined : onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-order-modal-title"
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-1.5rem)] max-w-md max-h-[min(90vh,calc(100dvh-1.5rem))] overflow-y-auto bg-white rounded-2xl shadow-2xl z-[231] p-5 sm:p-6 animate-in zoom-in-95 duration-200"
      >
        <div className="flex items-center justify-between pb-4 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-red-100 text-red-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h3 id="cancel-order-modal-title" className="font-display font-bold text-zinc-900 text-base">
                Cancel Order
              </h3>
              <p className="font-mono text-xs text-gray-500">#{displayOrderId}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={cancelling}
            onClick={onClose}
            className="min-h-10 min-w-10 inline-flex items-center justify-center p-1 text-gray-500 hover:text-zinc-900 rounded-md transition-colors disabled:opacity-50"
            aria-label="Close cancellation dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="p-3.5 bg-amber-50 border border-amber-200/80 rounded-xl text-xs text-amber-900 leading-relaxed">
            <p className="font-semibold text-amber-950 mb-0.5">Please Note:</p>
            You can cancel orders while they are in <strong>Pending</strong> or <strong>Processing</strong> status. Reserved warehouse tile stock will automatically be released back to inventory.
            {isPaid && (
              <span className="block mt-1 font-medium text-amber-950">
                Since this order was paid online, a full Stripe refund to your original card will be initiated automatically.
              </span>
            )}
          </div>

          <div>
            <label htmlFor="cancel-reason-select" className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1.5">
              Reason for Cancellation
            </label>
            <select
              id="cancel-reason-select"
              value={selectedReason}
              onChange={(e) => setSelectedReason(e.target.value)}
              disabled={cancelling}
              className="w-full text-xs font-medium px-3 py-2.5 rounded-xl border border-gray-200 bg-white text-zinc-900 outline-none focus:border-yellow-500 focus:ring-2 focus:ring-yellow-500/20 transition-all min-h-11"
            >
              {COMMON_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cancel-reason-details" className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1.5">
              Additional Details {selectedReason === "Other reason" ? "(Required)" : "(Optional)"}
            </label>
            <textarea
              id="cancel-reason-details"
              rows={2}
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              disabled={cancelling}
              placeholder={
                selectedReason === "Other reason"
                  ? "Please explain why you wish to cancel..."
                  : "Any additional notes or feedback for our team..."
              }
              required={selectedReason === "Other reason"}
              className="w-full text-xs font-medium px-3 py-2 rounded-xl border border-gray-200 bg-white text-zinc-900 outline-none focus:border-yellow-500 focus:ring-2 focus:ring-yellow-500/20 transition-all resize-none placeholder:text-gray-400"
            />
          </div>

          {error && (
            <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3">
            <button
              type="button"
              disabled={cancelling}
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-zinc-700 hover:bg-gray-50 transition-colors uppercase tracking-wider disabled:opacity-50"
            >
              Keep Order
            </button>
            <button
              type="submit"
              disabled={cancelling}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold uppercase tracking-wider transition-colors shadow-sm disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {cancelling ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Cancelling...
                </>
              ) : (
                "Confirm Cancellation"
              )}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
