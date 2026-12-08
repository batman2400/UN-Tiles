"use client";

import { AlertTriangle } from "lucide-react";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="max-w-[1360px] mx-auto py-8">
      <div className="bg-white rounded-xl border border-[#e7e2da] shadow-[0_1px_2px_rgba(28,25,23,0.04)] p-8 text-center">
        <div className="w-12 h-12 mx-auto mb-4 bg-red-50 border border-red-200/70 rounded-xl flex items-center justify-center">
          <AlertTriangle className="w-6 h-6 text-red-600" />
        </div>
        <h2 className="text-lg font-semibold text-[#1c1917] mb-1.5">Unable to Load View</h2>
        <p className="text-sm text-[#78716c] mb-6 max-w-md mx-auto">
          {error.message || "An unexpected error occurred while loading this page."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="px-5 py-2 bg-[#1c1917] text-white rounded-lg text-sm font-medium hover:bg-[#2e2a27] transition-colors"
        >
          Retry
        </button>
      </div>
    </div>
  );
}
