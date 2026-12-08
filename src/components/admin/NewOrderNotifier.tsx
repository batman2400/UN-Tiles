"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ShoppingCart, X } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { formatOrderDisplayId, parseAndFormatTotal } from "@/lib/orderFormatting";

interface Toast {
  id: string;
  orderId: string;
  total: string;
}

/**
 * Global, layout-level listener that surfaces a toast the moment a new order
 * is inserted anywhere in the store — so admins on the Dashboard or Inventory
 * page don't need to have the Orders tab open to notice new business.
 */
export function NewOrderNotifier() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const channel = supabase
      .channel("admin-new-order-notifier")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders" },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (payload: any) => {
          const id = payload.new.id as string;
          const total = payload.new.total as string;
          const toast: Toast = { id: `${id}-${Date.now()}`, orderId: id, total };

          setToasts((prev) => [...prev, toast]);
          setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== toast.id));
          }, 8000);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  const dismiss = (id: string) => setToasts((prev) => prev.filter((t) => t.id !== id));

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 right-4 sm:left-auto sm:right-5 z-[300] flex flex-col gap-2.5 w-auto sm:w-full max-w-sm">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="flex items-start gap-3 bg-[#1c1917] text-white border border-white/10 rounded-xl shadow-xl p-3.5 cursor-pointer animate-in slide-in-from-bottom-4 fade-in duration-200 hover:bg-[#2a2623] transition-colors"
          onClick={() => router.push("/admin/orders")}
        >
          <div className="w-8 h-8 rounded-lg bg-[#b8860b]/20 flex items-center justify-center shrink-0">
            <ShoppingCart className="w-4 h-4 text-[#d4a942]" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-white">New order received</p>
              <span className="text-[11px] font-medium text-[#d4a942] shrink-0">View →</span>
            </div>
            <p className="text-xs text-stone-400 mt-0.5 truncate tabular-nums">
              #{formatOrderDisplayId(toast.orderId)} · {parseAndFormatTotal(toast.total)}
            </p>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              dismiss(toast.id);
            }}
            className="text-stone-400 hover:text-white p-0.5 rounded transition-colors shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
