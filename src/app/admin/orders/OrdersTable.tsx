"use client";

import { useState, useMemo, useEffect } from "react";
import {
  CheckCircle,
  AlertTriangle,
  Package,
  Search,
  ChevronDown,
  Truck,
  Store,
  Download,
  Eye,
  X,
  Mail,
  Phone,
  Calendar,
  MapPin,
  MessageSquare,
  MessageSquareQuote,
  Clock,
  History,
  Check,
  ArrowRight,
  ShieldAlert,
  Pencil,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { downloadCsv } from "@/lib/csv";
import { formatAddressSnapshot, isDeliveryMethod, type AddressSnapshot } from "@/lib/address";
import {
  formatDateColombo,
  formatOrderDisplayId,
  parseAndFormatTotal,
} from "@/lib/orderFormatting";
import { updateOrderStatus, bulkUpdateOrderStatus } from "@/app/actions/admin";
import { useModalBehavior } from "@/hooks/useModalBehavior";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  getOrderStatusSelectClasses,
} from "@/components/admin/StatusBadge";
import { AdminPagination } from "@/components/admin/AdminPagination";

export interface StatusHistoryItem {
  status: string;
  description?: string | null;
  timestamp: string;
  updated_by?: string | null;
}

export interface AdminOrder {
  id: string;
  status: string;
  status_description: string | null;
  status_history: StatusHistoryItem[];
  status_updated_at: string | null;
  items: string;
  total: string;
  delivery_method: string;
  delivery_address: AddressSnapshot | null;
  payment_method?: string | null;
  payment_status?: string | null;
  payment_details?: Record<string, unknown> | null;
  date: string;
  profiles: {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
  } | null;
}

interface RowState {
  isUpdating: boolean;
  feedback: { type: "success" | "error"; message: string } | null;
}

interface StatusModalState {
  orderId: string;
  currentStatus: string;
  targetStatus: string;
  description: string;
  customerName: string;
  orderDisplayId: string;
  error?: string | null;
}

interface BulkModalState {
  targetStatus: string;
  description: string;
  orderIds: string[];
  error?: string | null;
}

const ORDER_STATUSES = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"];
const PAGE_SIZE = 10;

const STATUS_PRESETS: Record<string, string[]> = {
  Processing: [
    "Order confirmed and queued for tile precision cutting.",
    "Tile batch retrieved from warehouse inventory and undergoing quality check.",
    "Order is being prepared and palletized for collection/dispatch.",
  ],
  Shipped: [
    "Dispatched via freight courier logistics. Tracking details attached.",
    "Out for direct delivery to specified job site/address today.",
    "Shipment handed over to regional carrier; estimated arrival in 1–2 business days.",
  ],
  Delivered: [
    "Order safely delivered to recipient and signed on site.",
    "Order collected in person from UN Tiles flagship showroom.",
    "Delivery completed successfully.",
  ],
  Cancelled: [
    "Order cancelled per customer request. Deducted stock restored to inventory.",
    "Order cancelled due to duplicate submission. Stock restored.",
    "Order cancelled. Please contact customer support for further assistance.",
  ],
  Pending: [
    "Order placed and awaiting verification by UN Tiles fulfillment team.",
    "Awaiting confirmation of custom cutting specifications.",
  ],
};

export function OrdersTable({
  initialOrders,
  initialStatusFilter = "All",
}: {
  initialOrders: AdminOrder[];
  initialStatusFilter?: string;
}) {
  const supabase = useMemo(() => createClient(), []);

  const [orders, setOrders] = useState<AdminOrder[]>(initialOrders);
  const [rowStates, setRowStates] = useState<Record<string, RowState>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter);
  const [deliveryMethodFilter, setDeliveryMethodFilter] = useState<string>("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState(ORDER_STATUSES[0]);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const [viewOrder, setViewOrder] = useState<AdminOrder | null>(null);

  const [statusModal, setStatusModal] = useState<StatusModalState | null>(null);
  const [isSubmittingStatus, setIsSubmittingStatus] = useState(false);
  const [bulkModal, setBulkModal] = useState<BulkModalState | null>(null);

  useModalBehavior(Boolean(statusModal), () => setStatusModal(null), isSubmittingStatus);
  useModalBehavior(Boolean(bulkModal), () => setBulkModal(null), isBulkUpdating);
  useModalBehavior(Boolean(viewOrder && !statusModal), () => setViewOrder(null), false);

  useEffect(() => {
    setOrders(initialOrders);
  }, [initialOrders]);

  useEffect(() => {
    const channel = supabase
      .channel("admin-orders-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (payload: any) => {
          if (payload.eventType === "INSERT") {
            const incoming = payload.new as AdminOrder & { user_id?: string };
            setOrders((prev) =>
              prev.some((o) => o.id === incoming.id) ? prev : [incoming, ...prev]
            );
            if (incoming.user_id) {
              void supabase
                .from("profiles")
                .select("first_name, last_name, email, phone")
                .eq("id", incoming.user_id)
                .maybeSingle()
                .then(({ data: profile }: { data: AdminOrder["profiles"] }) => {
                  if (!profile) return;
                  setOrders((prev) =>
                    prev.map((o) => (o.id === incoming.id ? { ...o, profiles: profile } : o))
                  );
                });
            }
          } else if (payload.eventType === "UPDATE") {
            setOrders((prev) =>
              prev.map((o) => (o.id === payload.new.id ? { ...o, ...payload.new } : o))
            );
            setViewOrder((prev) =>
              prev && prev.id === payload.new.id ? { ...prev, ...payload.new } : prev
            );
          } else if (payload.eventType === "DELETE") {
            setOrders((prev) => prev.filter((o) => o.id !== payload.old.id));
            setViewOrder((prev) => (prev && prev.id === payload.old.id ? null : prev));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { All: orders.length };
    for (const s of ORDER_STATUSES) counts[s] = 0;
    for (const o of orders) {
      counts[o.status] = (counts[o.status] ?? 0) + 1;
    }
    return counts;
  }, [orders]);

  const hasActiveFilters =
    statusFilter !== "All" || deliveryMethodFilter !== "All" || Boolean(searchQuery.trim());

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== "All" && o.status !== statusFilter) return false;
      if (deliveryMethodFilter !== "All" && o.delivery_method !== deliveryMethodFilter) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const customerName = `${o.profiles?.first_name || ""} ${o.profiles?.last_name || ""}`.toLowerCase();
      return (
        o.id.toLowerCase().includes(q) ||
        customerName.includes(q) ||
        (o.profiles?.email || "").toLowerCase().includes(q) ||
        (o.status_description || "").toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery, statusFilter, deliveryMethodFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedOrders = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredOrders.slice(start, start + PAGE_SIZE);
  }, [filteredOrders, safePage]);

  const getRowState = (id: string): RowState => {
    return rowStates[id] ?? { isUpdating: false, feedback: null };
  };

  const updateRowState = (id: string, patch: Partial<RowState>) => {
    setRowStates((prev) => ({
      ...prev,
      [id]: { ...getRowState(id), ...patch },
    }));
  };

  const openStatusModal = (order: AdminOrder, targetStatus: string) => {
    const customerName =
      `${order.profiles?.first_name || ""} ${order.profiles?.last_name || ""}`.trim() ||
      order.profiles?.email ||
      "Customer";
    const orderDisplayId = `#${formatOrderDisplayId(order.id)}`;

    setStatusModal({
      orderId: order.id,
      currentStatus: order.status,
      targetStatus,
      description: order.status === targetStatus ? order.status_description || "" : "",
      customerName,
      orderDisplayId,
    });
  };

  const handleConfirmStatusUpdate = async () => {
    if (!statusModal) return;
    const { orderId, targetStatus, description, currentStatus } = statusModal;
    setIsSubmittingStatus(true);
    setStatusModal((prev) => (prev ? { ...prev, error: null } : null));
    updateRowState(orderId, { isUpdating: true, feedback: null });

    try {
      const result = await updateOrderStatus({
        orderId,
        newStatus: targetStatus,
        statusDescription: description.trim() || null,
      });

      if (!result.success) {
        setStatusModal((prev) => (prev ? { ...prev, error: result.error } : null));
        updateRowState(orderId, {
          isUpdating: false,
          feedback: { type: "error", message: result.error },
        });
        return;
      }

      const updatedOrders = orders.map((o) => {
        if (o.id === orderId) {
          return {
            ...o,
            status: targetStatus,
            payment_status: result.paymentStatus ?? o.payment_status,
            status_description: result.statusDescription ?? null,
            status_history: result.statusHistory ?? o.status_history,
            status_updated_at: result.statusUpdatedAt ?? new Date().toISOString(),
          };
        }
        return o;
      });

      setOrders(updatedOrders);

      if (viewOrder && viewOrder.id === orderId) {
        setViewOrder((prev) =>
          prev
            ? {
                ...prev,
                status: targetStatus,
                payment_status: result.paymentStatus ?? prev.payment_status,
                status_description: result.statusDescription ?? null,
                status_history: result.statusHistory ?? prev.status_history,
                status_updated_at: result.statusUpdatedAt ?? new Date().toISOString(),
              }
            : null
        );
      }

      const restored = currentStatus !== "Cancelled" && targetStatus === "Cancelled";
      updateRowState(orderId, {
        isUpdating: false,
        feedback: {
          type: "success",
          message: restored ? "Cancelled — stock restored" : "Status updated",
        },
      });

      setStatusModal(null);

      setTimeout(() => {
        updateRowState(orderId, { feedback: null });
      }, 3000);
    } catch {
      const msg = "Session expired or network error. Please refresh and try again.";
      setStatusModal((prev) => (prev ? { ...prev, error: msg } : null));
      updateRowState(orderId, {
        isUpdating: false,
        feedback: { type: "error", message: msg },
      });
    } finally {
      setIsSubmittingStatus(false);
    }
  };

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allVisibleSelected =
    paginatedOrders.length > 0 && paginatedOrders.every((o) => selectedIds.has(o.id));

  const toggleSelectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        paginatedOrders.forEach((o) => next.delete(o.id));
      } else {
        paginatedOrders.forEach((o) => next.add(o.id));
      }
      return next;
    });
  };

  const openBulkModal = () => {
    if (selectedIds.size === 0) return;
    setBulkModal({
      targetStatus: bulkStatus,
      description: "",
      orderIds: Array.from(selectedIds),
    });
  };

  const handleConfirmBulkUpdate = async () => {
    if (!bulkModal) return;
    setIsBulkUpdating(true);
    setBulkModal((prev) => (prev ? { ...prev, error: null } : null));

    try {
      const { orderIds, targetStatus, description } = bulkModal;
      const result = await bulkUpdateOrderStatus({
        orderIds,
        newStatus: targetStatus,
        statusDescription: description.trim() || null,
      });

      if (!result.success) {
        setBulkModal((prev) => (prev ? { ...prev, error: result.error } : null));
        return;
      }

      const succeeded = new Set(result.succeededIds);
      const statusMap = result.paymentStatusById ?? {};
      setOrders((prev) =>
        prev.map((o) =>
          succeeded.has(o.id)
            ? {
                ...o,
                status: targetStatus,
                payment_status: statusMap[o.id] ?? o.payment_status,
                status_description: description.trim() || null,
                status_updated_at: new Date().toISOString(),
              }
            : o
        )
      );
      setSelectedIds(new Set(result.failed.map((f) => f.id)));

      if (result.failed.length > 0) {
        const preview = result.failed.slice(0, 3).map((f) => `${f.id}: ${f.error}`).join("; ");
        setBulkModal((prev) =>
          prev
            ? {
                ...prev,
                orderIds: result.failed.map((f) => f.id),
                error: `${result.succeededIds.length} updated, ${result.failed.length} skipped (${preview})`,
              }
            : null
        );
        return;
      }

      setBulkModal(null);
    } catch {
      setBulkModal((prev) =>
        prev ? { ...prev, error: "Session expired or network error. Please refresh and try again." } : null
      );
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `orders-export-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Order ID",
        "Date",
        "Customer Name",
        "Email",
        "Phone",
        "Delivery Method",
        "Delivery Address",
        "Payment Status",
        "Payment Method",
        "Transaction ID",
        "Items",
        "Total",
        "Status",
        "Status Description",
      ],
      filteredOrders.map((o) => [
        o.id,
        new Date(o.date).toLocaleString(),
        `${o.profiles?.first_name || ""} ${o.profiles?.last_name || ""}`.trim(),
        o.profiles?.email || "",
        o.profiles?.phone || "",
        o.delivery_method,
        formatAddressSnapshot(o.delivery_address),
        o.payment_status || "Pending",
        o.payment_method || "Cash on Delivery",
        o.payment_details ? String((o.payment_details as Record<string, unknown>).transaction_id || "") : "",
        o.items,
        o.total,
        o.status,
        o.status_description || "",
      ])
    );
  };

  const clearFilters = () => {
    setStatusFilter("All");
    setDeliveryMethodFilter("All");
    setSearchQuery("");
    setCurrentPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1c1917]">Orders</h1>
          <p className="text-sm text-[#78716c] mt-1">
            Track fulfillment progress, payment status, and customer notes.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          title="Export currently filtered orders to CSV"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#e0d9cf] bg-white text-sm font-medium text-[#1c1917] hover:bg-[#f5f2ed] hover:border-[#d1c8bc] transition-colors self-start sm:self-auto"
        >
          <Download className="w-4 h-4 text-[#57534e]" />
          <span>Export CSV</span>
        </button>
      </div>

      <div className="bg-white rounded-xl border border-[#e7e2da] shadow-[0_1px_2px_rgba(28,25,23,0.04)] overflow-hidden">
        {/* Status Tabs */}
        <div
          className="px-4 sm:px-5 pt-2 border-b border-[#e7e2da] flex items-center gap-1 overflow-x-auto"
          role="tablist"
          aria-label="Filter orders by status"
        >
          {["All", ...ORDER_STATUSES].map((tab) => {
            const isActive = statusFilter === tab;
            const count = statusCounts[tab] ?? 0;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setStatusFilter(tab);
                  setCurrentPage(1);
                }}
                className={`inline-flex items-center gap-2 px-3 py-2.5 text-xs border-b-2 transition-colors whitespace-nowrap -mb-px ${
                  isActive
                    ? "border-[#b8860b] text-[#1c1917] font-semibold"
                    : "border-transparent text-[#78716c] font-medium hover:text-[#1c1917]"
                }`}
              >
                <span>{tab}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums ${
                    isActive
                      ? "bg-[#f5f2ed] text-[#1c1917]"
                      : "bg-[#faf8f5] text-[#78716c]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Secondary Filters */}
        <div className="p-4 border-b border-[#e7e2da] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#78716c]" />
            <input
              type="text"
              placeholder="Search order ID, customer, email, or note..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 bg-[#faf8f5] border border-[#e0d9cf] rounded-lg text-sm text-[#1c1917] placeholder:text-stone-400 outline-none focus:bg-white focus:border-[#b8860b] focus:ring-2 focus:ring-[#b8860b]/15 transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by delivery method"
              className="bg-white border border-[#e0d9cf] rounded-lg px-3 py-2 text-sm text-[#1c1917] outline-none focus:border-[#b8860b] focus:ring-2 focus:ring-[#b8860b]/15 cursor-pointer"
              value={deliveryMethodFilter}
              onChange={(e) => {
                setDeliveryMethodFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="All">All delivery methods</option>
              <option value="Island-wide Delivery">Island-wide Delivery</option>
              <option value="Cash on Delivery">Cash on Delivery</option>
              <option value="Pickup from Store">Pickup from Store</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-medium text-[#57534e] hover:text-[#1c1917] px-2.5 py-2 rounded-lg hover:bg-[#f5f2ed] transition-colors"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Bulk Selection Bar */}
        {selectedIds.size > 0 && (
          <div className="bg-[#1c1917] text-white px-4 sm:px-5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium tabular-nums">
                {selectedIds.size} {selectedIds.size === 1 ? "order" : "orders"} selected
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={bulkStatus}
                  onChange={(e) => setBulkStatus(e.target.value)}
                  className="bg-white/10 border border-white/20 text-white text-xs rounded-lg px-2.5 py-1.5 outline-none cursor-pointer"
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s} className="bg-[#1c1917]">
                      {s === "Cancelled" ? "Cancelled (restore stock)" : s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={openBulkModal}
                  disabled={isBulkUpdating}
                  className="px-3 py-1.5 bg-[#b8860b] hover:bg-[#9e7209] text-white text-xs font-medium rounded-lg transition-colors disabled:opacity-50"
                >
                  Apply Status & Note
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-xs font-medium text-stone-300 hover:text-white transition-colors self-start sm:self-auto"
            >
              Clear selection
            </button>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[980px]">
            <thead>
              <tr className="bg-[#faf8f5] border-b border-[#e7e2da]">
                <th className="px-4 py-3 w-10">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    className="w-4 h-4 rounded border-stone-300 cursor-pointer accent-[#b8860b]"
                    aria-label="Select all visible orders"
                  />
                </th>
                <th className="px-4 py-3 text-xs font-medium text-[#78716c]">Order</th>
                <th className="px-4 py-3 text-xs font-medium text-[#78716c]">Customer</th>
                <th className="px-4 py-3 text-xs font-medium text-[#78716c]">Delivery</th>
                <th className="px-4 py-3 text-xs font-medium text-[#78716c]">Items & Note</th>
                <th className="px-4 py-3 text-xs font-medium text-[#78716c] text-right">Total & Payment</th>
                <th className="px-4 py-3 text-xs font-medium text-[#78716c] text-right">Status</th>
                <th className="px-4 py-3 text-xs font-medium text-[#78716c] text-center w-14">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efe9e2]">
              {paginatedOrders.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-14 text-center text-sm text-[#78716c]">
                    <Package className="w-7 h-7 mx-auto mb-2.5 text-stone-300" />
                    No orders match your current filters.
                  </td>
                </tr>
              )}

              {paginatedOrders.map((order) => {
                const row = getRowState(order.id);
                const customerName =
                  `${order.profiles?.first_name || ""} ${order.profiles?.last_name || ""}`.trim() ||
                  order.profiles?.email ||
                  "Customer";

                return (
                  <tr
                    key={order.id}
                    className="bg-white hover:bg-[#faf8f5] transition-colors"
                  >
                    <td className="px-4 py-3.5 align-middle">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(order.id)}
                        onChange={() => toggleSelected(order.id)}
                        className="w-4 h-4 rounded border-stone-300 cursor-pointer accent-[#b8860b]"
                        aria-label={`Select order ${order.id}`}
                      />
                    </td>

                    <td className="px-4 py-3.5 align-middle">
                      <button
                        type="button"
                        onClick={() => setViewOrder(order)}
                        className="font-mono text-xs font-semibold text-[#1c1917] hover:text-[#b8860b] transition-colors text-left"
                      >
                        #{formatOrderDisplayId(order.id)}
                      </button>
                      <div className="text-xs text-[#78716c] mt-0.5 tabular-nums">
                        {formatDateColombo(order.date, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-middle">
                      <p className="text-sm font-medium text-[#1c1917]">{customerName}</p>
                      {order.profiles?.email && (
                        <p className="text-xs text-[#78716c] truncate max-w-[200px]">
                          {order.profiles.email}
                        </p>
                      )}
                      {order.profiles?.phone && (
                        <p className="text-xs text-[#78716c] tabular-nums">{order.profiles.phone}</p>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-middle">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[#1c1917]">
                        {isDeliveryMethod(order.delivery_method) ? (
                          <Truck className="w-3.5 h-3.5 text-[#78716c] shrink-0" />
                        ) : (
                          <Store className="w-3.5 h-3.5 text-[#78716c] shrink-0" />
                        )}
                        <span>{order.delivery_method || "Pickup"}</span>
                      </div>
                      {isDeliveryMethod(order.delivery_method) && order.delivery_address && (
                        <p
                          className="text-xs text-[#78716c] mt-0.5 max-w-[180px] truncate"
                          title={formatAddressSnapshot(order.delivery_address)}
                        >
                          {formatAddressSnapshot(order.delivery_address)}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-middle">
                      <p
                        className="text-xs font-medium text-[#57534e] max-w-[210px] truncate"
                        title={order.items}
                      >
                        {order.items}
                      </p>
                      {order.status_description ? (
                        <button
                          type="button"
                          onClick={() => openStatusModal(order, order.status)}
                          title={order.status_description}
                          className="mt-1 inline-flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 hover:bg-amber-100/80 px-2 py-0.5 rounded-md border border-amber-200/70 max-w-[210px] transition-colors text-left"
                        >
                          <MessageSquare className="w-3 h-3 text-amber-600 shrink-0" />
                          <span className="truncate">{order.status_description}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openStatusModal(order, order.status)}
                          className="mt-1 text-xs text-[#78716c] hover:text-[#1c1917] inline-flex items-center gap-1 transition-colors"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>Add note</span>
                        </button>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-middle text-right">
                      <span className="text-sm font-semibold text-[#1c1917] tabular-nums block mb-1">
                        {parseAndFormatTotal(order.total)}
                      </span>
                      <PaymentStatusBadge status={order.payment_status} />
                    </td>

                    <td className="px-4 py-3.5 align-middle text-right">
                      <div className="inline-flex flex-col items-end gap-1">
                        <div className="relative inline-block w-36">
                          <select
                            aria-label={`Order status for ${order.id}`}
                            value={order.status}
                            disabled={row.isUpdating}
                            onChange={(e) => openStatusModal(order, e.target.value)}
                            className={`w-full appearance-none pl-3 pr-7 py-1.5 text-xs font-medium rounded-lg border outline-none cursor-pointer disabled:opacity-50 transition-colors ${getOrderStatusSelectClasses(order.status)}`}
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s} className="bg-white text-[#1c1917]">
                                {s}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none opacity-60" />
                        </div>

                        {row.feedback && (
                          <div
                            className={`flex items-center gap-1 text-[11px] font-medium ${
                              row.feedback.type === "success" ? "text-emerald-700" : "text-red-600"
                            }`}
                          >
                            {row.feedback.type === "success" ? (
                              <CheckCircle className="w-3 h-3 shrink-0" />
                            ) : (
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                            )}
                            <span className="truncate max-w-[144px]">{row.feedback.message}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-middle text-center">
                      <button
                        type="button"
                        onClick={() => setViewOrder(order)}
                        title="View order details"
                        aria-label={`View details for order ${order.id}`}
                        className="p-1.5 rounded-lg text-[#78716c] hover:text-[#1c1917] hover:bg-[#f5f2ed] transition-colors"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <AdminPagination
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={filteredOrders.length}
          pageSize={PAGE_SIZE}
          visibleCount={paginatedOrders.length}
          itemLabel="order"
          itemLabelPlural="orders"
          onPageChange={setCurrentPage}
        />
      </div>

      {/* ── Status Update Modal ───────────────────────────────────── */}
      {statusModal && (
        <>
          <div
            className="fixed inset-0 bg-[#1c1917]/50 backdrop-blur-[2px] z-[220] animate-in fade-in duration-150"
            onClick={() => {
              if (!isSubmittingStatus) setStatusModal(null);
            }}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-status-modal-title"
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-1.5rem)] max-w-lg bg-white rounded-xl border border-[#e7e2da] shadow-2xl z-[221] animate-in zoom-in-95 duration-150 overflow-hidden flex flex-col max-h-[min(90vh,calc(100dvh-1.5rem))]"
          >
            <div className="flex items-start justify-between px-6 py-4 border-b border-[#e7e2da] bg-[#faf8f5] shrink-0">
              <div>
                <h3 id="order-status-modal-title" className="font-semibold text-[#1c1917] text-base">
                  Update Order Status
                </h3>
                <p className="text-xs text-[#78716c] mt-0.5">
                  Order <span className="font-mono font-medium text-[#1c1917]">{statusModal.orderDisplayId}</span> · {statusModal.customerName}
                </p>
              </div>
              <button
                type="button"
                disabled={isSubmittingStatus}
                onClick={() => setStatusModal(null)}
                aria-label="Close"
                className="text-[#78716c] hover:text-[#1c1917] p-1 rounded-lg hover:bg-[#efe9e2] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 flex flex-col gap-5 overflow-y-auto">
              {/* Transition Summary */}
              <div className="flex items-center justify-between p-3.5 bg-[#faf8f5] rounded-lg border border-[#e7e2da]">
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-[#78716c]">Current</span>
                  <OrderStatusBadge status={statusModal.currentStatus} />
                </div>
                <ArrowRight className="w-4 h-4 text-[#78716c]" />
                <div className="flex flex-col gap-1 items-end">
                  <span className="text-[11px] font-medium text-[#78716c]">New Status</span>
                  <div className="relative">
                    <select
                      value={statusModal.targetStatus}
                      onChange={(e) =>
                        setStatusModal((prev) => (prev ? { ...prev, targetStatus: e.target.value } : null))
                      }
                      className={`appearance-none pl-3 pr-7 py-1 rounded-lg border text-xs font-medium outline-none cursor-pointer ${getOrderStatusSelectClasses(statusModal.targetStatus)}`}
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s} className="bg-white text-[#1c1917]">
                          {s}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none opacity-60" />
                  </div>
                </div>
              </div>

              {statusModal.targetStatus === "Cancelled" && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5 text-xs text-red-800">
                  <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Inventory Stock Restoration</p>
                    <p className="text-red-700/90 mt-0.5">
                      Cancelling this order will automatically restore all reserved tile stock back into inventory.
                    </p>
                  </div>
                </div>
              )}

              {STATUS_PRESETS[statusModal.targetStatus] && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-[#57534e]">Quick Templates</span>
                  <div className="flex flex-wrap gap-1.5">
                    {STATUS_PRESETS[statusModal.targetStatus].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setStatusModal((prev) => (prev ? { ...prev, description: preset } : null))
                        }
                        className="text-xs bg-[#faf8f5] hover:bg-[#efe9e2] text-[#1c1917] px-2.5 py-1.5 rounded-lg border border-[#e7e2da] transition-colors text-left"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[#57534e] flex items-center gap-1.5">
                    <MessageSquareQuote className="w-3.5 h-3.5 text-[#b8860b]" />
                    <span>Customer Status Note</span>
                  </label>
                  <span className="text-[11px] text-[#78716c] tabular-nums">
                    {statusModal.description.length}/500
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={statusModal.description}
                  onChange={(e) =>
                    setStatusModal((prev) => (prev ? { ...prev, description: e.target.value } : null))
                  }
                  placeholder="Enter details for the customer (e.g. tracking reference, dispatch update)..."
                  className="w-full text-sm text-[#1c1917] p-3 bg-white border border-[#e0d9cf] rounded-lg outline-none focus:border-[#b8860b] focus:ring-2 focus:ring-[#b8860b]/15 transition-colors resize-none placeholder:text-stone-400"
                />
                <p className="text-[11px] text-[#78716c]">
                  Visible immediately to the customer on their order history page.
                </p>
              </div>

              {statusModal.error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{statusModal.error}</span>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-[#e7e2da] bg-[#faf8f5]/70 flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                disabled={isSubmittingStatus}
                onClick={() => setStatusModal(null)}
                className="px-4 py-2 rounded-lg border border-[#e0d9cf] bg-white text-[#1c1917] hover:bg-[#f5f2ed] text-xs font-medium transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmittingStatus}
                onClick={handleConfirmStatusUpdate}
                className="px-4 py-2 rounded-lg bg-[#1c1917] hover:bg-[#2e2a27] text-white text-xs font-medium transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                {isSubmittingStatus ? (
                  <>
                    <Clock className="w-3.5 h-3.5 animate-spin" />
                    <span>Updating...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Confirm Update</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </>
      )}

      {/* ── Bulk Status Update Modal ──────────────────────────────── */}
      {bulkModal && (
        <>
          <div
            className="fixed inset-0 bg-[#1c1917]/50 backdrop-blur-[2px] z-[220] animate-in fade-in duration-150"
            onClick={() => {
              if (!isBulkUpdating) setBulkModal(null);
            }}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="bulk-status-modal-title"
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-1.5rem)] max-w-lg bg-white rounded-xl border border-[#e7e2da] shadow-2xl z-[221] animate-in zoom-in-95 duration-150 overflow-hidden flex flex-col max-h-[min(90vh,calc(100dvh-1.5rem))]"
          >
            <div className="flex items-start justify-between px-6 py-4 border-b border-[#e7e2da] bg-[#faf8f5] shrink-0">
              <div>
                <h3 id="bulk-status-modal-title" className="font-semibold text-[#1c1917] text-base">
                  Bulk Update ({bulkModal.orderIds.length} Orders)
                </h3>
                <p className="text-xs text-[#78716c] mt-0.5">
                  Target status: <span className="font-medium text-[#1c1917]">{bulkModal.targetStatus}</span>
                </p>
              </div>
              <button
                type="button"
                disabled={isBulkUpdating}
                onClick={() => setBulkModal(null)}
                aria-label="Close"
                className="text-[#78716c] hover:text-[#1c1917] p-1 rounded-lg hover:bg-[#efe9e2] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 flex flex-col gap-4 overflow-y-auto">
              {bulkModal.targetStatus === "Cancelled" && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5 text-xs text-red-800">
                  <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <p>Cancelling these orders will return all deducted stock back to inventory.</p>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-[#57534e] flex items-center gap-1.5">
                  <MessageSquareQuote className="w-3.5 h-3.5 text-[#b8860b]" />
                  <span>Status Note for Selected Orders (Optional)</span>
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={bulkModal.description}
                  onChange={(e) =>
                    setBulkModal((prev) => (prev ? { ...prev, description: e.target.value } : null))
                  }
                  placeholder="Attach a note for all selected customers..."
                  className="w-full text-sm text-[#1c1917] p-3 bg-white border border-[#e0d9cf] rounded-lg outline-none focus:border-[#b8860b] focus:ring-2 focus:ring-[#b8860b]/15 transition-colors resize-none placeholder:text-stone-400"
                />
              </div>

              {bulkModal.error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{bulkModal.error}</span>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-[#e7e2da] bg-[#faf8f5]/70 flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                disabled={isBulkUpdating}
                onClick={() => setBulkModal(null)}
                className="px-4 py-2 rounded-lg border border-[#e0d9cf] bg-white text-[#1c1917] hover:bg-[#f5f2ed] text-xs font-medium transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isBulkUpdating}
                onClick={handleConfirmBulkUpdate}
                className="px-4 py-2 rounded-lg bg-[#1c1917] hover:bg-[#2e2a27] text-white text-xs font-medium transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                {isBulkUpdating ? (
                  <>
                    <Clock className="w-3.5 h-3.5 animate-spin" />
                    <span>Updating {bulkModal.orderIds.length} Orders...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Apply to {bulkModal.orderIds.length} Orders</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </>
      )}

      {/* ── Order Details Side Drawer ─────────────────────────────── */}
      {viewOrder && (
        <>
          <div
            className="fixed inset-0 bg-[#1c1917]/50 backdrop-blur-[2px] z-[200] animate-in fade-in duration-150"
            onClick={() => setViewOrder(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-order-drawer-title"
            className="fixed right-0 top-0 h-full w-full max-w-md bg-white border-l border-[#e7e2da] shadow-2xl z-[201] flex flex-col animate-in slide-in-from-right duration-200 overflow-y-auto pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#e7e2da] bg-[#faf8f5] sticky top-0 z-10">
              <div>
                <h3 id="admin-order-drawer-title" className="font-semibold text-[#1c1917] text-base">
                  Order Details
                </h3>
                <p className="font-mono text-xs text-[#78716c] mt-0.5">
                  #{formatOrderDisplayId(viewOrder.id)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewOrder(null)}
                aria-label="Close order details"
                className="text-[#78716c] hover:text-[#1c1917] p-1 rounded-lg hover:bg-[#efe9e2] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="divide-y divide-[#efe9e2] flex-1">
              {/* Fulfillment Status */}
              <div className="p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#78716c]">Fulfillment Status</span>
                  <OrderStatusBadge status={viewOrder.status} />
                </div>

                {viewOrder.status_description && (
                  <div className="p-3 bg-amber-50/80 border border-amber-200/70 rounded-lg text-xs text-amber-900">
                    <span className="text-[11px] font-semibold text-amber-800 block mb-1">
                      Latest Status Note
                    </span>
                    <p className="leading-relaxed">{viewOrder.status_description}</p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => openStatusModal(viewOrder, viewOrder.status)}
                  className="w-full py-2 px-3 bg-white hover:bg-[#f5f2ed] text-[#1c1917] border border-[#e0d9cf] rounded-lg text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5 text-[#57534e]" />
                  <span>Update Status / Add Note</span>
                </button>
              </div>

              {/* Status Timeline */}
              {viewOrder.status_history && viewOrder.status_history.length > 0 && (
                <div className="p-6">
                  <p className="text-xs font-medium text-[#78716c] mb-3.5 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5" />
                    <span>Status Timeline</span>
                  </p>
                  <div className="relative pl-5 space-y-3.5 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-px before:bg-[#e7e2da]">
                    {viewOrder.status_history
                      .slice()
                      .reverse()
                      .map((entry, idx) => (
                        <div key={idx} className="relative">
                          <div
                            className={`absolute -left-5 top-1.5 w-3 h-3 rounded-full border-2 bg-white ${
                              idx === 0 ? "border-[#b8860b]" : "border-[#d6cfc4]"
                            }`}
                          />
                          <div className="bg-[#faf8f5] rounded-lg p-3 border border-[#efe9e2]">
                            <div className="flex items-center justify-between gap-2">
                              <OrderStatusBadge status={entry.status} />
                              <span className="text-[11px] text-[#78716c] tabular-nums">
                                {formatDateColombo(entry.timestamp, {
                                  month: "short",
                                  day: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            </div>
                            {entry.description && (
                              <p className="text-xs text-[#1c1917] mt-2 leading-relaxed">
                                {entry.description}
                              </p>
                            )}
                            {entry.updated_by && (
                              <span className="text-[11px] text-[#78716c] mt-1 block">
                                by {entry.updated_by}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* Customer */}
              <div className="p-6 space-y-2">
                <p className="text-xs font-medium text-[#78716c]">Customer</p>
                <p className="text-sm font-medium text-[#1c1917]">
                  {`${viewOrder.profiles?.first_name || ""} ${viewOrder.profiles?.last_name || ""}`.trim() ||
                    "Customer"}
                </p>
                {viewOrder.profiles?.email && (
                  <p className="text-xs text-[#57534e] flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-[#78716c] shrink-0" />
                    <span>{viewOrder.profiles.email}</span>
                  </p>
                )}
                {viewOrder.profiles?.phone && (
                  <p className="text-xs text-[#57534e] flex items-center gap-2 tabular-nums">
                    <Phone className="w-3.5 h-3.5 text-[#78716c] shrink-0" />
                    <span>{viewOrder.profiles.phone}</span>
                  </p>
                )}
              </div>

              {/* Payment */}
              <div className="p-6 space-y-2.5 text-xs">
                <p className="text-xs font-medium text-[#78716c]">Payment</p>
                <div className="flex items-center justify-between">
                  <span className="text-[#57534e]">Status</span>
                  <PaymentStatusBadge
                    status={viewOrder.payment_status}
                    method={viewOrder.payment_method}
                    showMethodTag
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#57534e]">Method</span>
                  <span className="font-medium text-[#1c1917]">
                    {viewOrder.payment_method || "Cash on Delivery"}
                  </span>
                </div>
                {viewOrder.payment_details &&
                  Boolean((viewOrder.payment_details as Record<string, unknown>).transaction_id) && (
                    <div className="pt-2 border-t border-[#efe9e2] font-mono text-[11px] space-y-1">
                      <div className="flex justify-between text-[#78716c]">
                        <span>Txn Reference</span>
                        <span className="text-[#1c1917] font-medium">
                          {String((viewOrder.payment_details as Record<string, unknown>).transaction_id)}
                        </span>
                      </div>
                      {Boolean((viewOrder.payment_details as Record<string, unknown>).auth_code) && (
                        <div className="flex justify-between text-[#78716c]">
                          <span>Auth Code</span>
                          <span className="text-[#1c1917]">
                            {String((viewOrder.payment_details as Record<string, unknown>).auth_code)}
                          </span>
                        </div>
                      )}
                      {Boolean((viewOrder.payment_details as Record<string, unknown>).card_brand) && (
                        <div className="flex justify-between text-[#78716c]">
                          <span>Card</span>
                          <span className="text-[#1c1917]">
                            {String((viewOrder.payment_details as Record<string, unknown>).card_brand)} ••••{" "}
                            {String((viewOrder.payment_details as Record<string, unknown>).last4 ?? "")}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
              </div>

              {/* Order Info & Delivery */}
              <div className="p-6 space-y-2.5 text-xs">
                <p className="text-xs font-medium text-[#78716c]">Fulfillment & Delivery</p>
                <p className="text-[#1c1917] flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-[#78716c] shrink-0" />
                  <span>
                    {formatDateColombo(viewOrder.date, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                </p>
                <p className="text-[#1c1917] flex items-center gap-2">
                  {isDeliveryMethod(viewOrder.delivery_method) ? (
                    <Truck className="w-3.5 h-3.5 text-[#78716c] shrink-0" />
                  ) : (
                    <Store className="w-3.5 h-3.5 text-[#78716c] shrink-0" />
                  )}
                  <span>{viewOrder.delivery_method || "Pickup from Store"}</span>
                </p>

                {isDeliveryMethod(viewOrder.delivery_method) && (
                  <div className="pt-2">
                    {viewOrder.delivery_address?.line1 ? (
                      <div className="flex items-start gap-2 text-[#57534e]">
                        <MapPin className="w-3.5 h-3.5 text-[#78716c] mt-0.5 shrink-0" />
                        <div>
                          {viewOrder.delivery_address.label && (
                            <p className="font-medium text-[#1c1917]">
                              {viewOrder.delivery_address.label}
                            </p>
                          )}
                          <p>{viewOrder.delivery_address.line1}</p>
                          {viewOrder.delivery_address.line2 && (
                            <p>{viewOrder.delivery_address.line2}</p>
                          )}
                          {viewOrder.delivery_address.country && (
                            <p>{viewOrder.delivery_address.country}</p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-[#78716c]">No delivery address on this order.</p>
                    )}
                  </div>
                )}
              </div>

              {/* Items */}
              <div className="p-6 space-y-2">
                <p className="text-xs font-medium text-[#78716c]">Items</p>
                <div className="bg-[#faf8f5] border border-[#efe9e2] rounded-lg p-3.5 text-xs text-[#1c1917] whitespace-pre-wrap leading-relaxed">
                  {viewOrder.items}
                </div>
              </div>

              {/* Total */}
              <div className="p-6 flex items-center justify-between bg-[#faf8f5]">
                <span className="text-sm font-medium text-[#57534e]">Order Total</span>
                <span className="text-lg font-semibold text-[#1c1917] tabular-nums">
                  {parseAndFormatTotal(viewOrder.total)}
                </span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
