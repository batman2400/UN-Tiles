"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

interface AdminPaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  visibleCount: number;
  itemLabel: string;
  itemLabelPlural: string;
  onPageChange: (page: number) => void;
}

export function AdminPagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  visibleCount,
  itemLabel,
  itemLabelPlural,
  onPageChange,
}: AdminPaginationProps) {
  const start = visibleCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalItems);
  const unit = totalItems === 1 ? itemLabel : itemLabelPlural;

  return (
    <div className="border-t border-[#e7e2da] bg-[#faf8f5]/70 px-4 sm:px-5 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
      <p className="text-xs text-[#78716c] tabular-nums">
        Showing <span className="font-medium text-[#1c1917]">{start}</span>
        {"–"}
        <span className="font-medium text-[#1c1917]">{end}</span> of{" "}
        <span className="font-medium text-[#1c1917]">{totalItems}</span> {unit}
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          aria-label="Previous page"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e0d9cf] bg-white text-xs font-medium text-[#1c1917] hover:bg-[#f5f2ed] transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Previous</span>
        </button>

        <span className="text-xs font-medium text-[#57534e] tabular-nums px-2">
          Page <span className="text-[#1c1917]">{currentPage}</span> of {totalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
          aria-label="Next page"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e0d9cf] bg-white text-xs font-medium text-[#1c1917] hover:bg-[#f5f2ed] transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
