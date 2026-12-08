import { CheckCircle2, Clock, ShieldCheck } from "lucide-react";

const BASE_PILL =
  "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap";

function getOrderStatusStyle(status: string): {
  pill: string;
  dot: string;
  select: string;
} {
  switch (status) {
    case "Pending":
      return {
        pill: "bg-amber-50 text-amber-800 border-amber-200/80",
        dot: "bg-amber-500",
        select: "bg-amber-50/70 text-amber-900 border-amber-200 hover:border-amber-300",
      };
    case "Processing":
      return {
        pill: "bg-sky-50 text-sky-800 border-sky-200/80",
        dot: "bg-sky-500",
        select: "bg-sky-50/70 text-sky-900 border-sky-200 hover:border-sky-300",
      };
    case "Shipped":
      return {
        pill: "bg-indigo-50 text-indigo-800 border-indigo-200/80",
        dot: "bg-indigo-500",
        select: "bg-indigo-50/70 text-indigo-900 border-indigo-200 hover:border-indigo-300",
      };
    case "Delivered":
      return {
        pill: "bg-emerald-50 text-emerald-800 border-emerald-200/80",
        dot: "bg-emerald-500",
        select: "bg-emerald-50/70 text-emerald-900 border-emerald-200 hover:border-emerald-300",
      };
    case "Cancelled":
      return {
        pill: "bg-red-50 text-red-800 border-red-200/80",
        dot: "bg-red-500",
        select: "bg-red-50/70 text-red-900 border-red-200 hover:border-red-300",
      };
    default:
      return {
        pill: "bg-stone-100 text-stone-700 border-stone-200",
        dot: "bg-stone-400",
        select: "bg-stone-50 text-stone-800 border-stone-200 hover:border-stone-300",
      };
  }
}

export function getOrderStatusSelectClasses(status: string): string {
  return getOrderStatusStyle(status).select;
}

export function OrderStatusBadge({ status }: { status: string }) {
  const styles = getOrderStatusStyle(status);
  return (
    <span className={`${BASE_PILL} ${styles.pill}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${styles.dot}`} aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function PaymentStatusBadge({
  status,
  method,
  showMethodTag = false,
}: {
  status?: string | null;
  method?: string | null;
  showMethodTag?: boolean;
}) {
  if (status === "Paid") {
    const label = showMethodTag && method?.includes("Stripe") ? "Paid · Stripe" : "Paid";
    return (
      <span className={`${BASE_PILL} bg-emerald-50 text-emerald-800 border-emerald-200/80`}>
        <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }

  if (status === "Refunded") {
    return (
      <span className={`${BASE_PILL} bg-slate-100 text-slate-700 border-slate-200`}>
        <ShieldCheck className="w-3 h-3 text-slate-600 shrink-0" />
        <span>Refunded</span>
      </span>
    );
  }

  if (status === "Refund Pending") {
    return (
      <span className={`${BASE_PILL} bg-orange-50 text-orange-800 border-orange-200/80`}>
        <Clock className="w-3 h-3 text-orange-600 shrink-0" />
        <span>Refund Pending</span>
      </span>
    );
  }

  return (
    <span className={`${BASE_PILL} bg-amber-50 text-amber-800 border-amber-200/80`}>
      <Clock className="w-3 h-3 text-amber-600 shrink-0" />
      <span>Pending</span>
    </span>
  );
}

export function StockStatusBadge({ stock }: { stock: number }) {
  if (stock <= 0) {
    return (
      <span className={`${BASE_PILL} bg-red-50 text-red-800 border-red-200/80`}>
        <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" aria-hidden="true" />
        <span>Out of stock</span>
      </span>
    );
  }

  if (stock <= 50) {
    return (
      <span className={`${BASE_PILL} bg-amber-50 text-amber-800 border-amber-200/80`}>
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
        <span>Low stock</span>
      </span>
    );
  }

  return (
    <span className={`${BASE_PILL} bg-emerald-50 text-emerald-800 border-emerald-200/80`}>
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
      <span>In stock</span>
    </span>
  );
}

export function RoleBadge({ role }: { role: string }) {
  if (role === "admin") {
    return (
      <span className={`${BASE_PILL} bg-[#3d4f5f]/10 text-[#3d4f5f] border-[#3d4f5f]/20`}>
        <ShieldCheck className="w-3 h-3 shrink-0" />
        <span>Admin</span>
      </span>
    );
  }

  return (
    <span className={`${BASE_PILL} bg-[#faf8f5] text-[#57534e] border-[#e7e2da]`}>
      <span>Customer</span>
    </span>
  );
}

export function AuditEntityBadge({
  entityType,
  label,
}: {
  entityType: string;
  label: string;
}) {
  let colorClasses = "bg-[#faf8f5] text-[#57534e] border-[#e7e2da]";
  switch (entityType) {
    case "order":
      colorClasses = "bg-sky-50 text-sky-800 border-sky-200/80";
      break;
    case "product":
      colorClasses = "bg-emerald-50 text-emerald-800 border-emerald-200/80";
      break;
    case "category":
      colorClasses = "bg-indigo-50 text-indigo-800 border-indigo-200/80";
      break;
  }

  return <span className={`${BASE_PILL} ${colorClasses}`}>{label}</span>;
}
