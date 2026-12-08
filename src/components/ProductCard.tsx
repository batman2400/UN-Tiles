"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { ShoppingCart, Check, AlertTriangle } from "lucide-react";
import { useCart } from "@/context/CartContext";
import type { Product } from "@/data/products";
import { productHasParsableSize } from "@/lib/tile-planner";

const LKR_FORMATTER = new Intl.NumberFormat("en-LK", {
  style: "currency",
  currency: "LKR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function ProductCard({
  product,
  priority = false,
}: {
  product: Product;
  priority?: boolean;
}) {
  const { addToCart } = useCart();
  const [justAdded, setJustAdded] = useState(false);
  const defaultQty = product.stockSqft > 0 ? Math.min(10, product.stockSqft) : 1;
  const syncKey = `${product.id}:${product.stockSqft}`;
  const [prevSyncKey, setPrevSyncKey] = useState(syncKey);
  const [qty, setQty] = useState(defaultQty);
  const [qtyInput, setQtyInput] = useState(String(defaultQty));
  const [stockNotice, setStockNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const addedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (prevSyncKey !== syncKey) {
    setPrevSyncKey(syncKey);
    setQty(defaultQty);
    setQtyInput(String(defaultQty));
    setStockNotice(null);
  }

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    };
  }, []);

  const showNotice = useCallback((message: string) => {
    setStockNotice(message);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setStockNotice(null), 3500);
  }, []);

  const isOutOfStock = product.stockSqft <= 0;
  const isLowStock = product.stockSqft > 0 && product.stockSqft <= 100;

  const commitQtyDraft = useCallback((): number => {
    const parsed = parseInt(qtyInput, 10);
    if (isNaN(parsed) || parsed < 1) {
      setQty(1);
      setQtyInput("1");
      return 1;
    }
    if (product.stockSqft > 0 && parsed > product.stockSqft) {
      setQty(product.stockSqft);
      setQtyInput(String(product.stockSqft));
      showNotice(`Only ${product.stockSqft} sq\u00A0ft available in stock.`);
      return product.stockSqft;
    }
    setQty(parsed);
    setQtyInput(String(parsed));
    return parsed;
  }, [qtyInput, product.stockSqft, showNotice]);

  const handleQuickAdd = useCallback(() => {
    if (isOutOfStock || justAdded) return;

    const targetQty = commitQtyDraft();

    const added = addToCart(
      {
        id: product.id,
        name: product.name,
        image: product.image,
        category: product.category,
        price_per_sqft: product.pricePerSqft,
        stockSqft: product.stockSqft,
        dimensions: product.dimensions,
        finish: product.finish,
      },
      targetQty
    );

    if (!added) {
      showNotice(
        `Max stock reached (${product.stockSqft} sq\u00A0ft total in warehouse).`
      );
      return;
    }

    setStockNotice(null);
    setJustAdded(true);
    if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    addedTimerRef.current = setTimeout(() => setJustAdded(false), 1800);
  }, [addToCart, commitQtyDraft, product, isOutOfStock, justAdded, showNotice]);

  return (
    <div className="group flex h-full min-w-0 flex-col bg-surface-container-lowest premium-shadow hover:premium-shadow-lg transition-shadow duration-500 rounded-2xl overflow-hidden">
      {/* Image */}
      <div className="relative aspect-square overflow-hidden bg-surface-container">
        <Link
          href={`/collections/${product.id}`}
          className="absolute inset-0 z-0"
          aria-label={`Buy ${product.name} tile in Sri Lanka`}
        >
          <Image
            src={product.image || "/tiles/floor_agaria.jpg"}
            alt={`${product.name} ${product.dimensions} ${product.finish} ${product.category} tile`}
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover group-hover:scale-105 transition-transform duration-700"
            priority={priority}
          />
        </Link>

        {/* Low Stock Badge */}
        {isLowStock && (
          <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-10 flex items-center gap-1 bg-[#9f403d]/90 backdrop-blur-sm px-2 py-1 sm:px-3 sm:py-1.5 rounded-md pointer-events-none">
            <AlertTriangle className="w-3 h-3 text-white shrink-0" aria-hidden="true" />
            <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider sm:tracking-widest text-white">
              Low Stock
            </span>
          </div>
        )}

        {/* Out of Stock Overlay */}
        {isOutOfStock && (
          <div className="absolute inset-0 z-10 bg-black/45 flex items-center justify-center pointer-events-none">
            <span className="text-xs font-bold uppercase tracking-widest text-white bg-black/60 backdrop-blur-sm px-4 py-2 rounded-lg">
              Out of Stock
            </span>
          </div>
        )}

        {/* Hover Overlay with Quick Add (hidden from keyboard tab order since bottom Add button is always available) */}
        {!isOutOfStock && (
          <div className="hidden sm:block" aria-hidden="true">
            <div className="product-card-overlay">
              <button
                type="button"
                tabIndex={-1}
                onClick={handleQuickAdd}
                disabled={justAdded}
                className={`overlay-btn px-6 py-3 rounded-xl text-xs font-semibold uppercase tracking-widest transition-colors flex items-center gap-2 ${
                  justAdded
                    ? "bg-emerald-700 text-white"
                    : "bg-white text-on-surface hover:bg-zinc-900 hover:text-white"
                }`}
              >
                {justAdded ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Added to Cart</span>
                  </>
                ) : (
                  <>
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>Quick Add</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Details */}
      <div className="flex flex-1 min-w-0 flex-col p-3 sm:p-5 space-y-1.5 sm:space-y-2">
        <p className="text-[10px] sm:text-xs uppercase tracking-widest text-amber-800 font-semibold truncate">
          {product.category}
        </p>
        <h3 className="text-sm sm:text-lg font-display font-semibold text-on-surface line-clamp-2 leading-snug min-h-[2.5rem] sm:min-h-[3.25rem]">
          <Link href={`/collections/${product.id}`} className="hover:text-amber-800 transition-colors">
            {product.name}
          </Link>
        </h3>

        {/* Metadata row */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-on-surface-variant">
          <span className="truncate">{product.dimensions}</span>
          <span className="w-1 h-1 shrink-0 rounded-full bg-outline-variant" aria-hidden="true" />
          <span className="truncate">{product.finish}</span>
        </div>
        {productHasParsableSize(product.dimensions) && (
          <Link
            href={`/planner?product=${encodeURIComponent(product.id)}`}
            className="inline-flex items-center py-1 text-[11px] font-semibold uppercase tracking-wider text-amber-800 hover:underline w-fit"
          >
            Plan this room
          </Link>
        )}

        {/* Inline stock notice */}
        {stockNotice && (
          <p role="status" className="text-[11px] font-medium text-[#9f403d] leading-snug">
            {stockNotice}
          </p>
        )}

        {/* Price + Quick Add */}
        <div className="mt-auto flex min-w-0 flex-col gap-2.5 pt-2">
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <span className="font-bold text-sm sm:text-base text-on-surface truncate">
              {LKR_FORMATTER.format(product.pricePerSqft * qty)}
            </span>
            <span className="text-[10px] sm:text-[11px] text-on-surface-variant shrink-0">
              {LKR_FORMATTER.format(product.pricePerSqft)}/ft²
            </span>
          </div>
          <div className="flex w-full min-w-0 items-center gap-1.5 sm:gap-2">
            {!isOutOfStock && (
              <div className="relative flex items-center shrink-0">
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label={`Quantity in square feet for ${product.name}`}
                  title="Quantity in sq ft"
                  value={qtyInput}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (!/^\d*$/.test(raw)) return;
                    setQtyInput(raw);
                    if (raw) {
                      const parsed = parseInt(raw, 10);
                      if (parsed >= 1) {
                        setQty(Math.min(parsed, product.stockSqft));
                      }
                    } else {
                      setQty(1);
                    }
                  }}
                  onBlur={() => {
                    commitQtyDraft();
                  }}
                  className="w-14 sm:w-16 min-h-10 shrink-0 pl-2 pr-5 sm:pr-7 py-1.5 text-xs font-medium border border-outline/60 bg-transparent rounded-lg outline-none focus:border-accent text-center sm:text-left"
                  disabled={justAdded}
                />
                <span className="pointer-events-none absolute right-1.5 sm:right-2 text-[9px] font-semibold text-on-surface-variant uppercase">
                  ft²
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={handleQuickAdd}
              disabled={isOutOfStock || justAdded}
              className={`flex min-h-10 min-w-0 flex-1 items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap overflow-hidden rounded-lg transition-all duration-300 ${
                isOutOfStock
                  ? "bg-surface-container-high text-on-surface-variant/60 cursor-not-allowed w-full"
                  : justAdded
                  ? "bg-emerald-700 text-white"
                  : "bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm"
              }`}
            >
              {isOutOfStock ? (
                "Sold Out"
              ) : justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <ShoppingCart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Add</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
