"use client";

import { useState, useMemo, useEffect } from "react";
import {
  CheckCircle,
  AlertTriangle,
  Package,
  Search,
  Image as ImageIcon,
  Loader2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  Trash2,
  Pencil,
  X,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import Image from "next/image";
import { AddCategoryModal } from "@/components/admin/AddCategoryModal";
import { AddProductModal } from "@/components/admin/AddProductModal";
import { EditProductModal } from "@/components/admin/EditProductModal";
import { StockStatusBadge } from "@/components/admin/StatusBadge";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { useModalBehavior } from "@/hooks/useModalBehavior";
import { downloadCsv } from "@/lib/csv";
import { adjustProductStock, bulkAdjustProductStock, deleteProduct } from "@/app/actions/admin";

const PAGE_SIZE = 10;
type SortKey = "name" | "sku" | "category_slug" | "price_per_sqft" | "stock_sqft";
export type StockFilter = "all" | "low" | "out";

export interface AdminProduct {
  id: string;
  sku: string;
  name: string;
  stock_sqft: number;
  price_per_sqft: number;
  category_slug: string;
  image: string;
  dimensions?: string;
  finish?: string;
  application?: string;
}

interface RowState {
  editValue: string;
  isUpdating: boolean;
  feedback: { type: "success" | "error"; message: string } | null;
}

function formatCategoryName(slug: string, categories: { name: string; slug: string }[]): string {
  const match = categories.find((c) => c.slug === slug);
  if (match) return match.name;
  return slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function InventoryTable({
  initialProducts,
  categories,
  initialStockFilter = "all",
  initialCategoryFilter = "all",
}: {
  initialProducts: AdminProduct[];
  categories: { name: string; slug: string }[];
  initialStockFilter?: StockFilter;
  initialCategoryFilter?: string;
}) {
  const supabase = useMemo(() => createClient(), []);

  const [products, setProducts] = useState<AdminProduct[]>(initialProducts);
  const [rowStates, setRowStates] = useState<Record<string, RowState>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>(initialCategoryFilter);
  const [stockFilter, setStockFilter] = useState<StockFilter>(initialStockFilter);
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: "asc" | "desc" } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkRestockAmount, setBulkRestockAmount] = useState("");
  const [isBulkRestocking, setIsBulkRestocking] = useState(false);
  const [bulkFeedback, setBulkFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useModalBehavior(Boolean(deleteTarget), () => setDeleteTarget(null), isDeleting);

  useEffect(() => {
    setProducts(initialProducts);
  }, [initialProducts]);

  useEffect(() => {
    const channel = supabase
      .channel("admin-products-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (payload: any) => {
          if (payload.eventType === "INSERT") {
            const incoming = payload.new as AdminProduct;
            setProducts((prev) =>
              prev.some((p) => p.id === incoming.id) ? prev : [incoming, ...prev]
            );
          } else if (payload.eventType === "UPDATE") {
            setProducts((prev) =>
              prev.map((p) =>
                p.id === payload.new.id ? { ...p, ...payload.new } : p
              )
            );
          } else if (payload.eventType === "DELETE") {
            setProducts((prev) => prev.filter((p) => p.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock_sqft > 0 && p.stock_sqft <= 50).length,
    [products]
  );
  const outOfStockCount = useMemo(
    () => products.filter((p) => p.stock_sqft <= 0).length,
    [products]
  );

  const hasActiveFilters =
    Boolean(searchQuery.trim()) || categoryFilter !== "all" || stockFilter !== "all";

  const filteredProducts = useMemo(() => {
    let result = [...products];

    if (categoryFilter !== "all") {
      result = result.filter((p) => p.category_slug === categoryFilter);
    }

    if (stockFilter === "low") {
      result = result.filter((p) => p.stock_sqft <= 50);
    } else if (stockFilter === "out") {
      result = result.filter((p) => p.stock_sqft <= 0);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category_slug.toLowerCase().includes(q)
      );
    }

    if (sortConfig !== null) {
      const { key, direction } = sortConfig;
      const dir = direction === "asc" ? 1 : -1;
      result.sort((a, b) => {
        if (key === "price_per_sqft" || key === "stock_sqft") {
          return (a[key] - b[key]) * dir;
        }
        return a[key].localeCompare(b[key]) * dir;
      });
    }

    return result;
  }, [products, searchQuery, categoryFilter, stockFilter, sortConfig]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredProducts.slice(start, start + PAGE_SIZE);
  }, [filteredProducts, safePage]);

  const handleSort = (key: SortKey) => {
    let direction: "asc" | "desc" = "asc";
    if (sortConfig && sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
    setCurrentPage(1);
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortConfig?.key !== key) {
      return (
        <ArrowUpDown className="w-3 h-3 text-stone-400 opacity-0 group-hover:opacity-100 transition-opacity" />
      );
    }
    return sortConfig.direction === "asc" ? (
      <ArrowUp className="w-3 h-3 text-[#1c1917]" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#1c1917]" />
    );
  };

  const getRowState = (id: string): RowState => {
    return (
      rowStates[id] ?? {
        editValue: "",
        isUpdating: false,
        feedback: null,
      }
    );
  };

  const updateRowState = (id: string, patch: Partial<RowState>) => {
    setRowStates((prev) => {
      const current = prev[id] ?? {
        editValue: "",
        isUpdating: false,
        feedback: null,
      };
      return { ...prev, [id]: { ...current, ...patch } };
    });
  };

  const handleUpdate = async (product: AdminProduct) => {
    const row = getRowState(product.id);
    const amount = parseFloat(row.editValue);

    if (isNaN(amount) || amount === 0) {
      updateRowState(product.id, {
        feedback: { type: "error", message: "Enter a non-zero amount." },
      });
      return;
    }

    updateRowState(product.id, { isUpdating: true, feedback: null });

    try {
      const result = await adjustProductStock({ productId: product.id, amount });

      if (!result.success) {
        updateRowState(product.id, {
          isUpdating: false,
          feedback: { type: "error", message: result.error },
        });
        return;
      }

      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, stock_sqft: result.newStock } : p))
      );

      updateRowState(product.id, {
        isUpdating: false,
        editValue: "",
        feedback: {
          type: "success",
          message: `${amount > 0 ? "+" : ""}${amount} → ${result.newStock.toLocaleString()} sq ft`,
        },
      });

      setTimeout(() => {
        updateRowState(product.id, { feedback: null });
      }, 3000);
    } catch {
      updateRowState(product.id, {
        isUpdating: false,
        feedback: { type: "error", message: "Session expired or network error." },
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const { id: productId } = deleteTarget;

    setIsDeleting(true);
    updateRowState(productId, { isUpdating: true, feedback: null });

    try {
      const result = await deleteProduct({ productId });

      if (!result.success) {
        updateRowState(productId, {
          isUpdating: false,
          feedback: { type: "error", message: result.error },
        });
        setDeleteTarget(null);
        return;
      }

      setProducts((prev) => prev.filter((p) => p.id !== productId));

      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(productId);
        return next;
      });
      setDeleteTarget(null);
    } catch {
      updateRowState(productId, {
        isUpdating: false,
        feedback: { type: "error", message: "Session expired or network error." },
      });
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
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
    paginatedProducts.length > 0 && paginatedProducts.every((p) => selectedIds.has(p.id));

  const toggleSelectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        paginatedProducts.forEach((p) => next.delete(p.id));
      } else {
        paginatedProducts.forEach((p) => next.add(p.id));
      }
      return next;
    });
  };

  const handleBulkRestock = async () => {
    const amount = parseFloat(bulkRestockAmount);
    if (selectedIds.size === 0 || isNaN(amount) || amount === 0) return;
    setIsBulkRestocking(true);
    setBulkFeedback(null);

    try {
      const result = await bulkAdjustProductStock({
        productIds: Array.from(selectedIds),
        amount,
      });

      if (!result.success) {
        setBulkFeedback({ type: "error", message: result.error });
        return;
      }

      const newStockById = new Map(result.updates.map((u) => [u.id, u.newStock]));
      const failedIds = new Set(result.failed.map((f) => f.id));

      setProducts((prev) =>
        prev.map((p) =>
          newStockById.has(p.id) ? { ...p, stock_sqft: newStockById.get(p.id)! } : p
        )
      );

      setSelectedIds(failedIds);
      setBulkRestockAmount("");

      if (result.failed.length > 0) {
        setBulkFeedback({
          type: "error",
          message: `Updated ${result.updates.length} products; ${result.failed.length} failed (${result.failed[0]?.error}).`,
        });
      } else {
        setBulkFeedback({
          type: "success",
          message: `Updated stock on ${result.updates.length} products.`,
        });
      }
    } catch {
      setBulkFeedback({
        type: "error",
        message: "Session expired or network error while restocking.",
      });
    } finally {
      setIsBulkRestocking(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `inventory-export-${new Date().toISOString().slice(0, 10)}.csv`,
      ["SKU", "Product Name", "Category", "Price per SqFt (LKR)", "Stock (SqFt)"],
      filteredProducts.map((p) => [p.sku, p.name, p.category_slug, p.price_per_sqft, p.stock_sqft])
    );
  };

  const clearFilters = () => {
    setSearchQuery("");
    setCategoryFilter("all");
    setStockFilter("all");
    setCurrentPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1c1917]">Inventory</h1>
          <p className="text-sm text-[#78716c] mt-1 tabular-nums">
            {products.length} {products.length === 1 ? "SKU" : "SKUs"} · {lowStockCount} low stock · {outOfStockCount} out of stock
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleExportCsv}
            title="Export currently filtered products to CSV"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#e0d9cf] bg-white text-sm font-medium text-[#1c1917] hover:bg-[#f5f2ed] hover:border-[#d1c8bc] transition-colors"
          >
            <Download className="w-4 h-4 text-[#57534e]" />
            <span>Export CSV</span>
          </button>
          <AddCategoryModal />
          <AddProductModal categories={categories} />
        </div>
      </div>

      {bulkFeedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-medium border flex items-center justify-between gap-3 ${
            bulkFeedback.type === "error"
              ? "bg-red-50 border-red-200 text-red-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          <span>{bulkFeedback.message}</span>
          <button
            type="button"
            onClick={() => setBulkFeedback(null)}
            className="text-current opacity-60 hover:opacity-100"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="bg-white rounded-xl border border-[#e7e2da] shadow-[0_1px_2px_rgba(28,25,23,0.04)] overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-[#e7e2da] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#78716c]" />
            <input
              type="text"
              placeholder="Search by SKU, name, or category..."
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
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-white border border-[#e0d9cf] rounded-lg px-3 py-2 text-sm text-[#1c1917] outline-none focus:border-[#b8860b] focus:ring-2 focus:ring-[#b8860b]/15 cursor-pointer"
            >
              <option value="all">All categories</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by stock level"
              value={stockFilter}
              onChange={(e) => {
                setStockFilter(e.target.value as StockFilter);
                setCurrentPage(1);
              }}
              className="bg-white border border-[#e0d9cf] rounded-lg px-3 py-2 text-sm text-[#1c1917] outline-none focus:border-[#b8860b] focus:ring-2 focus:ring-[#b8860b]/15 cursor-pointer"
            >
              <option value="all">All stock levels</option>
              <option value="low">Low stock (≤ 50 sq ft)</option>
              <option value="out">Out of stock</option>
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

        {/* Inline Bulk Selection Bar */}
        {selectedIds.size > 0 && (
          <div className="bg-[#1c1917] text-white px-4 sm:px-5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium tabular-nums">
                {selectedIds.size} {selectedIds.size === 1 ? "product" : "products"} selected
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  placeholder="+/- sq ft"
                  value={bulkRestockAmount}
                  onChange={(e) => setBulkRestockAmount(e.target.value)}
                  className="w-28 bg-white/10 border border-white/20 text-white placeholder:text-stone-400 text-xs font-mono rounded-lg px-2.5 py-1.5 outline-none focus:border-[#d4a942]"
                />
                <button
                  type="button"
                  onClick={handleBulkRestock}
                  disabled={isBulkRestocking || !bulkRestockAmount.trim()}
                  className="px-3 py-1.5 bg-[#b8860b] hover:bg-[#9e7209] text-white text-xs font-medium rounded-lg transition-colors disabled:opacity-50"
                >
                  {isBulkRestocking ? "Applying..." : "Apply to Stock"}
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
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead>
              <tr className="bg-[#faf8f5] border-b border-[#e7e2da]">
                <th className="px-4 py-3 w-10">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    className="w-4 h-4 rounded border-stone-300 cursor-pointer accent-[#b8860b]"
                    aria-label="Select all visible products"
                  />
                </th>
                <th
                  className="px-4 py-3 text-xs font-medium text-[#78716c] cursor-pointer hover:text-[#1c1917] transition-colors group"
                  onClick={() => handleSort("name")}
                >
                  <div className="flex items-center gap-1.5">Product {renderSortIcon("name")}</div>
                </th>
                <th
                  className="px-4 py-3 text-xs font-medium text-[#78716c] cursor-pointer hover:text-[#1c1917] transition-colors group"
                  onClick={() => handleSort("sku")}
                >
                  <div className="flex items-center gap-1.5">SKU {renderSortIcon("sku")}</div>
                </th>
                <th
                  className="px-4 py-3 text-xs font-medium text-[#78716c] cursor-pointer hover:text-[#1c1917] transition-colors group"
                  onClick={() => handleSort("category_slug")}
                >
                  <div className="flex items-center gap-1.5">Category {renderSortIcon("category_slug")}</div>
                </th>
                <th
                  className="px-4 py-3 text-xs font-medium text-[#78716c] text-right cursor-pointer hover:text-[#1c1917] transition-colors group"
                  onClick={() => handleSort("price_per_sqft")}
                >
                  <div className="flex items-center justify-end gap-1.5">Price {renderSortIcon("price_per_sqft")}</div>
                </th>
                <th
                  className="px-4 py-3 text-xs font-medium text-[#78716c] text-right cursor-pointer hover:text-[#1c1917] transition-colors group"
                  onClick={() => handleSort("stock_sqft")}
                >
                  <div className="flex items-center justify-end gap-1.5">Stock {renderSortIcon("stock_sqft")}</div>
                </th>
                <th className="px-4 py-3 text-xs font-medium text-[#78716c]">Restock</th>
                <th className="px-4 py-3 text-xs font-medium text-[#78716c] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efe9e2]">
              {paginatedProducts.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-14 text-center text-sm text-[#78716c]">
                    <Package className="w-7 h-7 mx-auto mb-2.5 text-stone-300" />
                    No products match your current filters.
                  </td>
                </tr>
              )}
              {paginatedProducts.map((product) => {
                const row = getRowState(product.id);
                const metaParts = [product.dimensions, product.finish].filter(Boolean);

                return (
                  <tr
                    key={product.id}
                    className="group bg-white hover:bg-[#faf8f5] transition-colors"
                  >
                    <td className="px-4 py-3.5 align-middle">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(product.id)}
                        onChange={() => toggleSelected(product.id)}
                        className="w-4 h-4 rounded border-stone-300 cursor-pointer accent-[#b8860b]"
                        aria-label={`Select ${product.name}`}
                      />
                    </td>

                    <td className="px-4 py-3.5 align-middle">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative w-9 h-9 rounded-lg bg-[#faf8f5] flex items-center justify-center overflow-hidden shrink-0 border border-[#e7e2da]">
                          {product.image ? (
                            <Image
                              src={product.image}
                              alt={product.name}
                              fill
                              sizes="36px"
                              className="object-cover"
                            />
                          ) : (
                            <ImageIcon className="w-4 h-4 text-stone-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-sm text-[#1c1917] truncate">
                            {product.name}
                          </p>
                          {metaParts.length > 0 && (
                            <p className="text-xs text-[#78716c] truncate">
                              {metaParts.join(" · ")}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-middle">
                      <span className="font-mono text-xs text-[#57534e]">
                        {product.sku}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 align-middle">
                      <span className="text-xs font-medium text-[#57534e]">
                        {formatCategoryName(product.category_slug, categories)}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 align-middle text-right">
                      <span className="text-sm font-medium text-[#1c1917] tabular-nums">
                        Rs {product.price_per_sqft.toLocaleString()}
                      </span>
                      <span className="text-[11px] text-[#78716c] ml-1">/ sq ft</span>
                    </td>

                    <td className="px-4 py-3.5 align-middle text-right">
                      <div className="inline-flex flex-col items-end gap-1">
                        <span className="text-sm font-semibold text-[#1c1917] tabular-nums">
                          {product.stock_sqft.toLocaleString()} sq ft
                        </span>
                        <StockStatusBadge stock={product.stock_sqft} />
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-middle">
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <div className="flex items-center bg-white rounded-lg border border-[#e0d9cf] focus-within:border-[#b8860b] focus-within:ring-2 focus-within:ring-[#b8860b]/15 transition-colors overflow-hidden">
                            <input
                              type="number"
                              placeholder="+/-"
                              value={row.editValue}
                              onChange={(e) =>
                                updateRowState(product.id, { editValue: e.target.value })
                              }
                              className="w-16 text-center px-2 py-1 text-xs font-mono font-medium bg-transparent outline-none text-[#1c1917] placeholder:text-stone-400"
                            />
                            <button
                              type="button"
                              onClick={() => handleUpdate(product)}
                              disabled={row.isUpdating || !row.editValue.trim()}
                              className="px-2.5 py-1.5 bg-[#1c1917] text-white text-[11px] font-medium hover:bg-[#2e2a27] disabled:opacity-30 disabled:hover:bg-[#1c1917] transition-colors flex items-center justify-center min-w-[48px]"
                            >
                              {row.isUpdating ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                "Apply"
                              )}
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            {[50, 100].map((inc) => (
                              <button
                                key={inc}
                                type="button"
                                onClick={() => {
                                  const typed = parseFloat(getRowState(product.id).editValue);
                                  const next = (isNaN(typed) ? 0 : typed) + inc;
                                  updateRowState(product.id, { editValue: String(next) });
                                }}
                                className="text-[11px] font-mono font-medium text-[#57534e] hover:text-[#1c1917] bg-[#faf8f5] hover:bg-[#efe9e2] border border-[#e7e2da] px-1.5 py-1 rounded-md transition-colors"
                              >
                                +{inc}
                              </button>
                            ))}
                          </div>
                        </div>

                        {row.feedback && (
                          <div
                            className={`flex items-center gap-1 text-[11px] font-medium ${
                              row.feedback.type === "success"
                                ? "text-emerald-700"
                                : "text-red-600"
                            }`}
                          >
                            {row.feedback.type === "success" ? (
                              <CheckCircle className="w-3 h-3 shrink-0" />
                            ) : (
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                            )}
                            <span>{row.feedback.message}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-middle text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingProduct(product)}
                          disabled={row.isUpdating}
                          className="p-1.5 rounded-lg text-[#78716c] hover:text-[#1c1917] hover:bg-[#f5f2ed] transition-colors disabled:opacity-30"
                          title="Edit product"
                          aria-label={`Edit ${product.name}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ id: product.id, name: product.name })}
                          disabled={row.isUpdating}
                          className="p-1.5 rounded-lg text-[#78716c] hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
                          title="Delete product"
                          aria-label={`Delete ${product.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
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
          totalItems={filteredProducts.length}
          pageSize={PAGE_SIZE}
          visibleCount={paginatedProducts.length}
          itemLabel="product"
          itemLabelPlural="products"
          onPageChange={setCurrentPage}
        />
      </div>

      {editingProduct && (
        <EditProductModal
          key={editingProduct.id}
          product={editingProduct}
          categories={categories}
          onClose={() => setEditingProduct(null)}
          onUpdated={(updated) => {
            setProducts((prev) =>
              prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p))
            );
            updateRowState(updated.id, {
              feedback: { type: "success", message: "Product updated" },
            });
            setTimeout(() => {
              updateRowState(updated.id, { feedback: null });
            }, 3000);
          }}
        />
      )}

      {deleteTarget && (
        <>
          <div
            className="fixed inset-0 bg-[#1c1917]/50 backdrop-blur-[2px] z-[220] animate-[fade-in_0.2s_ease-out]"
            onClick={() => {
              if (!isDeleting) setDeleteTarget(null);
            }}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-product-modal-title"
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-1.5rem)] max-w-md max-h-[min(90vh,calc(100dvh-1.5rem))] overflow-y-auto bg-white rounded-xl border border-[#e7e2da] shadow-2xl z-[221] animate-[scale-in_0.2s_ease-out]"
          >
            <div className="p-6 flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-red-50 border border-red-200/70 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 id="delete-product-modal-title" className="font-semibold text-[#1c1917] text-base">
                  Delete Product
                </h3>
                <p className="text-xs text-[#57534e] mt-1 leading-relaxed">
                  Are you sure you want to delete <strong className="text-[#1c1917]">&ldquo;{deleteTarget.name}&rdquo;</strong>? This action cannot be undone.
                </p>
              </div>
            </div>
            <div className="px-6 py-3.5 bg-[#faf8f5]/70 border-t border-[#e7e2da] flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#e0d9cf] bg-white text-xs font-medium text-[#1c1917] hover:bg-[#f5f2ed] transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium transition-colors flex items-center gap-2 disabled:opacity-60"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  "Delete Product"
                )}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
