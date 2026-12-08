"use client";

import { useState, useMemo } from "react";
import { Search, Users, Download, Mail, Phone } from "lucide-react";
import { downloadCsv } from "@/lib/csv";
import { formatDateColombo } from "@/lib/orderFormatting";
import { RoleBadge } from "@/components/admin/StatusBadge";
import { AdminPagination } from "@/components/admin/AdminPagination";

export interface AdminCustomer {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  role: string;
  created_at: string;
  orderCount: number;
}

const PAGE_SIZE = 10;
type SortOption = "newest" | "orders" | "name";
type RoleFilter = "all" | "user" | "admin";

export function CustomersTable({ initialCustomers }: { initialCustomers: AdminCustomer[] }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [currentPage, setCurrentPage] = useState(1);

  const hasActiveFilters = Boolean(searchQuery.trim()) || roleFilter !== "all";

  const filteredCustomers = useMemo(() => {
    let result = [...initialCustomers];

    if (roleFilter !== "all") {
      result = result.filter((c) => (roleFilter === "admin" ? c.role === "admin" : c.role !== "admin"));
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter((c) => {
        const name = `${c.first_name} ${c.last_name}`.toLowerCase();
        return (
          name.includes(q) ||
          c.email.toLowerCase().includes(q) ||
          (c.phone || "").toLowerCase().includes(q)
        );
      });
    }

    if (sortBy === "orders") {
      result.sort((a, b) => b.orderCount - a.orderCount);
    } else if (sortBy === "name") {
      result.sort((a, b) => {
        const nameA = `${a.first_name} ${a.last_name}`.trim() || a.email;
        const nameB = `${b.first_name} ${b.last_name}`.trim() || b.email;
        return nameA.localeCompare(nameB);
      });
    } else {
      result.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }

    return result;
  }, [initialCustomers, searchQuery, roleFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedCustomers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredCustomers.slice(start, start + PAGE_SIZE);
  }, [filteredCustomers, safePage]);

  const handleExportCsv = () => {
    downloadCsv(
      `customers-export-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Name", "Email", "Phone", "Role", "Joined", "Total Orders"],
      filteredCustomers.map((c) => {
        const fullName = `${c.first_name} ${c.last_name}`.trim();
        const emailHandle = c.email ? c.email.split("@")[0] : "";
        return [
          fullName || emailHandle,
          c.email,
          c.phone,
          c.role,
          new Date(c.created_at).toLocaleDateString(),
          c.orderCount,
        ];
      })
    );
  };

  const clearFilters = () => {
    setSearchQuery("");
    setRoleFilter("all");
    setCurrentPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1c1917]">Customers</h1>
          <p className="text-sm text-[#78716c] mt-1 tabular-nums">
            {initialCustomers.length} registered{" "}
            {initialCustomers.length === 1 ? "account" : "accounts"} across the store.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          title="Export currently filtered customers to CSV"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#e0d9cf] bg-white text-sm font-medium text-[#1c1917] hover:bg-[#f5f2ed] hover:border-[#d1c8bc] transition-colors self-start sm:self-auto"
        >
          <Download className="w-4 h-4 text-[#57534e]" />
          <span>Export CSV</span>
        </button>
      </div>

      <div className="bg-white rounded-xl border border-[#e7e2da] shadow-[0_1px_2px_rgba(28,25,23,0.04)] overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-[#e7e2da] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#78716c]" />
            <input
              type="text"
              placeholder="Search by name, email, or phone..."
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
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as RoleFilter);
                setCurrentPage(1);
              }}
              className="bg-white border border-[#e0d9cf] rounded-lg px-3 py-2 text-sm text-[#1c1917] outline-none focus:border-[#b8860b] focus:ring-2 focus:ring-[#b8860b]/15 cursor-pointer"
            >
              <option value="all">All roles</option>
              <option value="user">Customers</option>
              <option value="admin">Admins</option>
            </select>

            <select
              aria-label="Sort customers"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as SortOption);
                setCurrentPage(1);
              }}
              className="bg-white border border-[#e0d9cf] rounded-lg px-3 py-2 text-sm text-[#1c1917] outline-none focus:border-[#b8860b] focus:ring-2 focus:ring-[#b8860b]/15 cursor-pointer"
            >
              <option value="newest">Newest first</option>
              <option value="orders">Most orders</option>
              <option value="name">Name (A–Z)</option>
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
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-[#faf8f5] border-b border-[#e7e2da]">
                <th className="px-5 py-3 text-xs font-medium text-[#78716c]">Customer</th>
                <th className="px-5 py-3 text-xs font-medium text-[#78716c]">Contact</th>
                <th className="px-5 py-3 text-xs font-medium text-[#78716c]">Role</th>
                <th className="px-5 py-3 text-xs font-medium text-[#78716c]">Joined</th>
                <th className="px-5 py-3 text-xs font-medium text-[#78716c] text-right">Orders</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efe9e2]">
              {paginatedCustomers.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-14 text-center text-sm text-[#78716c]">
                    <Users className="w-7 h-7 mx-auto mb-2.5 text-stone-300" />
                    No customers match your current filters.
                  </td>
                </tr>
              )}
              {paginatedCustomers.map((customer) => {
                const fullName = `${customer.first_name} ${customer.last_name}`.trim();
                const emailHandle = customer.email ? customer.email.split("@")[0] : "";
                const displayName = fullName || emailHandle || "Unnamed customer";
                const initials = fullName
                  ? `${customer.first_name?.[0] ?? ""}${customer.last_name?.[0] ?? ""}`.toUpperCase() || "?"
                  : emailHandle?.[0]?.toUpperCase() || "?";

                return (
                  <tr
                    key={customer.id}
                    className="bg-white hover:bg-[#faf8f5] transition-colors"
                  >
                    <td className="px-5 py-3.5 align-middle">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#f5f2ed] border border-[#e7e2da] text-[#1c1917] flex items-center justify-center text-xs font-semibold shrink-0">
                          {initials}
                        </div>
                        <span
                          className={`text-sm font-medium ${
                            fullName ? "text-[#1c1917]" : "text-[#78716c]"
                          }`}
                        >
                          {displayName}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 align-middle">
                      <div className="flex flex-col gap-0.5">
                        {customer.email && (
                          <span className="text-xs text-[#57534e] flex items-center gap-1.5">
                            <Mail className="w-3 h-3 text-[#78716c] shrink-0" />
                            <span>{customer.email}</span>
                          </span>
                        )}
                        {customer.phone && (
                          <span className="text-xs text-[#78716c] flex items-center gap-1.5 tabular-nums">
                            <Phone className="w-3 h-3 text-[#78716c] shrink-0" />
                            <span>{customer.phone}</span>
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 align-middle">
                      <RoleBadge role={customer.role} />
                    </td>
                    <td className="px-5 py-3.5 align-middle">
                      <span className="text-xs text-[#57534e] tabular-nums">
                        {formatDateColombo(customer.created_at, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 align-middle text-right">
                      <span className="text-sm font-semibold text-[#1c1917] tabular-nums">
                        {customer.orderCount}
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
          totalItems={filteredCustomers.length}
          pageSize={PAGE_SIZE}
          visibleCount={paginatedCustomers.length}
          itemLabel="customer"
          itemLabelPlural="customers"
          onPageChange={setCurrentPage}
        />
      </div>
    </div>
  );
}
