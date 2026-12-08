"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Check, ChevronDown, Search } from "lucide-react";
import type { Product } from "@/data/products";

function formatPrice(pricePerSqft: number): string {
  return new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(pricePerSqft);
}

export function ProductPicker({
  products,
  selectedId,
  onSelect,
}: {
  products: Product[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const selected = products.find((p) => p.id === selectedId) ?? null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.dimensions.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.finish.toLowerCase().includes(q)
    );
  }, [products, query]);

  useEffect(() => {
    if (!open) return;

    // Focus search input automatically only on desktop fine-pointer devices to avoid mobile virtual keyboard ambush
    if (typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches) {
      searchInputRef.current?.focus();
    }

    const onPointer = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const handleSelect = (id: string) => {
    onSelect(id);
    setOpen(false);
    setQuery("");
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setActiveIndex(0);
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="w-full min-h-14 flex items-center gap-3 px-3 py-2 bg-white rounded-xl border border-gray-200 text-left hover:border-accent/50 transition-colors"
      >
        {selected ? (
          <>
            <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-surface-container">
              <Image
                src={selected.image || "/tiles/floor_agaria.jpg"}
                alt=""
                fill
                sizes="40px"
                className="object-cover"
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-zinc-900 truncate">
                {selected.name}
              </span>
              <span className="block text-[11px] text-gray-500 truncate">
                {selected.dimensions} · {formatPrice(selected.pricePerSqft)}/sq ft
              </span>
            </span>
          </>
        ) : (
          <span className="flex-1 text-sm text-gray-500 px-1">Choose a tile</span>
        )}
        <ChevronDown className={`w-4 h-4 text-gray-400 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute z-30 mt-2 w-full rounded-xl border border-gray-200 bg-white shadow-lg overflow-hidden">
          <div className="relative p-2 border-b border-gray-100">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input
              ref={searchInputRef}
              type="search"
              aria-label="Filter tiles by name, size, category, or finish"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActiveIndex((i) => Math.min(i + 1, Math.max(0, filtered.length - 1)));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActiveIndex((i) => Math.max(i - 1, 0));
                } else if (e.key === "Enter" && filtered[activeIndex]) {
                  e.preventDefault();
                  handleSelect(filtered[activeIndex].id);
                }
              }}
              placeholder="Search name, size, finish…"
              className="w-full pl-8 pr-3 py-2 text-sm rounded-lg bg-gray-50 border border-gray-200 outline-none focus:border-accent"
            />
          </div>
          <ul role="listbox" aria-label="Catalog tiles" className="max-h-72 overflow-y-auto py-1">
            {filtered.length === 0 && (
              <li className="px-4 py-6 text-sm text-gray-500 text-center">No matching tiles.</li>
            )}
            {filtered.map((product, idx) => {
              const isSelected = product.id === selectedId;
              const isHighlighted = idx === activeIndex;
              const outOfStock = product.stockSqft <= 0;
              const lowStock = product.stockSqft > 0 && product.stockSqft <= 100;

              return (
                <li key={product.id} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    onClick={() => handleSelect(product.id)}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors ${
                      isSelected
                        ? "bg-amber-500/10"
                        : isHighlighted
                        ? "bg-gray-50"
                        : "hover:bg-gray-50"
                    }`}
                  >
                    <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-surface-container">
                      <Image
                        src={product.image || "/tiles/floor_agaria.jpg"}
                        alt=""
                        fill
                        sizes="40px"
                        className="object-cover"
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-zinc-900 truncate">
                        {product.name}
                      </span>
                      <span className="flex items-center gap-1.5 text-[11px] text-gray-500 truncate">
                        <span>
                          {product.dimensions} · {formatPrice(product.pricePerSqft)}/sq ft
                        </span>
                        {outOfStock && (
                          <span className="text-[10px] font-bold text-red-700 bg-red-50 px-1.5 py-0.5 rounded">
                            Out of stock
                          </span>
                        )}
                        {lowStock && (
                          <span className="text-[10px] font-bold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded">
                            Low
                          </span>
                        )}
                      </span>
                    </span>
                    {isSelected && <Check className="w-4 h-4 text-amber-800 shrink-0" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
