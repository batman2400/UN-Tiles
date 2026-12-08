"use client";

import { useState, useMemo } from "react";
import { Search, History, Download, ShoppingCart, Package, Tag } from "lucide-react";
import { downloadCsv } from "@/lib/csv";
import { formatDateColombo } from "@/lib/orderFormatting";
import { AuditEntityBadge } from "@/components/admin/StatusBadge";
import { AdminPagination } from "@/components/admin/AdminPagination";

export interface AuditLogEntry {
  id: string;
  admin_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown> | null;
  created_at: string;
}

const PAGE_SIZE = 20;

function formatActionLabel(action: string): string {
  return action
    .split(".")
    .join(" ")
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function getEntityIcon(entityType: string) {
  switch (entityType) {
    case "order":
      return ShoppingCart;
    case "product":
      return Package;
    case "category":
      return Tag;
    default:
      return History;
  }
}

function formatDetails(details: Record<string, unknown> | null): string {
  if (!details) return "—";

  if (typeof details.from !== "undefined" && typeof details.to !== "undefined") {
    return `${String(details.from)} → ${String(details.to)}`;
  }
  if (typeof details.count === "number") {
    const rest =
      typeof details.to !== "undefined"
        ? `to "${details.to}"`
        : typeof details.amount === "number"
          ? `${details.amount > 0 ? "+" : ""}${details.amount} sq ft`
          : "";
    return `${details.count} item${details.count === 1 ? "" : "s"}${rest ? ` — ${rest}` : ""}`;
  }
  if (typeof details.name === "string") {
    return details.name;
  }
  if (typeof details.sku === "string") {
    return `SKU ${details.sku}`;
  }

  const entries = Object.entries(details).slice(0, 3);
  return entries.map(([k, v]) => `${k}: ${String(v)}`).join(", ") || "—";
}

export function AuditLogTable({ initialEntries }: { initialEntries: AuditLogEntry[] }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("All");
  const [entityFilter, setEntityFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);

  const availableActions = useMemo(
    () => Array.from(new Set(initialEntries.map((e) => e.action))).sort(),
    [initialEntries]
  );

  const hasActiveFilters =
    actionFilter !== "All" || entityFilter !== "All" || Boolean(searchQuery.trim());

  const filteredEntries = useMemo(() => {
    return initialEntries.filter((e) => {
      if (actionFilter !== "All" && e.action !== actionFilter) return false;
      if (entityFilter !== "All" && e.entity_type !== entityFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (e.admin_email || "").toLowerCase().includes(q) ||
        e.entity_id.toLowerCase().includes(q) ||
        e.action.toLowerCase().includes(q) ||
        formatDetails(e.details).toLowerCase().includes(q)
      );
    });
  }, [initialEntries, searchQuery, actionFilter, entityFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedEntries = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredEntries.slice(start, start + PAGE_SIZE);
  }, [filteredEntries, safePage]);

  const handleExportCsv = () => {
    downloadCsv(
      `audit-log-export-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Timestamp", "Admin", "Action", "Entity Type", "Entity ID", "Details"],
      filteredEntries.map((e) => [
        new Date(e.created_at).toLocaleString(),
        e.admin_email || "",
        formatActionLabel(e.action),
        e.entity_type,
        e.entity_id,
        formatDetails(e.details),
      ])
    );
  };

  const clearFilters = () => {
    setSearchQuery("");
    setActionFilter("All");
    setEntityFilter("All");
    setCurrentPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1c1917]">Audit Log</h1>
          <p className="text-sm text-[#78716c] mt-1">
            Chronological record of administrative changes across products, categories, and orders.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          title="Export currently filtered log entries to CSV"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#e0d9cf] bg-white text-sm font-medium text-[#1c1917] hover:bg-[#f5f2ed] hover:border-[#d1c8bc] transition-colors self-start sm:self-auto"
        >
          <Download className="w-4 h-4 text-[#57534e]" />
          <span>Export CSV</span>
        </button>
      </div>

      <div className="bg-white rounded-xl border border-[#e7e2da] shadow-[0_1px_2px_rgba(28,25,23,0.04)] overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-[#e7e2da] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#78716c]" />
            <input
              type="text"
              placeholder="Search admin, entity ID, or details..."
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
              aria-label="Filter by entity type"
              value={entityFilter}
              onChange={(e) => {
                setEntityFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-white border border-[#e0d9cf] rounded-lg px-3 py-2 text-sm text-[#1c1917] outline-none focus:border-[#b8860b] focus:ring-2 focus:ring-[#b8860b]/15 cursor-pointer"
            >
              <option value="All">All entities</option>
              <option value="order">Orders</option>
              <option value="product">Products</option>
              <option value="category">Categories</option>
            </select>

            <select
              aria-label="Filter by action"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-white border border-[#e0d9cf] rounded-lg px-3 py-2 text-sm text-[#1c1917] outline-none focus:border-[#b8860b] focus:ring-2 focus:ring-[#b8860b]/15 cursor-pointer"
            >
              <option value="All">All actions</option>
              {availableActions.map((a) => (
                <option key={a} value={a}>
                  {formatActionLabel(a)}
                </option>
              ))}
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

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[880px]">
            <thead>
              <tr className="bg-[#faf8f5] border-b border-[#e7e2da]">
                <th className="px-5 py-3 text-xs font-medium text-[#78716c]">Timestamp</th>
                <th className="px-5 py-3 text-xs font-medium text-[#78716c]">Admin</th>
                <th className="px-5 py-3 text-xs font-medium text-[#78716c]">Action</th>
                <th className="px-5 py-3 text-xs font-medium text-[#78716c]">Entity</th>
                <th className="px-5 py-3 text-xs font-medium text-[#78716c]">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efe9e2]">
              {paginatedEntries.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-14 text-center text-sm text-[#78716c]">
                    <History className="w-7 h-7 mx-auto mb-2.5 text-stone-300" />
                    No audit log entries match your current filters.
                  </td>
                </tr>
              )}
              {paginatedEntries.map((entry) => {
                const EntityIcon = getEntityIcon(entry.entity_type);

                return (
                  <tr
                    key={entry.id}
                    className="bg-white hover:bg-[#faf8f5] transition-colors"
                  >
                    <td className="px-5 py-3.5 align-middle">
                      <span className="text-xs text-[#57534e] tabular-nums whitespace-nowrap">
                        {formatDateColombo(entry.created_at, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 align-middle">
                      <span className="text-sm font-medium text-[#1c1917]">
                        {entry.admin_email || "Unknown"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 align-middle">
                      <AuditEntityBadge
                        entityType={entry.entity_type}
                        label={formatActionLabel(entry.action)}
                      />
                    </td>
                    <td className="px-5 py-3.5 align-middle">
                      <div className="flex items-center gap-1.5 text-xs text-[#57534e] font-mono">
                        <EntityIcon className="w-3.5 h-3.5 text-[#78716c] shrink-0" />
                        <span className="truncate max-w-[140px]" title={entry.entity_id}>
                          {entry.entity_id}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 align-middle">
                      <span className="text-xs text-[#57534e]">
                        {formatDetails(entry.details)}
                      </span>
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
          totalItems={filteredEntries.length}
          pageSize={PAGE_SIZE}
          visibleCount={paginatedEntries.length}
          itemLabel="entry"
          itemLabelPlural="entries"
          onPageChange={setCurrentPage}
        />
      </div>
    </div>
  );
}
