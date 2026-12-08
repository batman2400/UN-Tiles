"use client";

import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import { ShoppingCart, Check, Calculator, AlertTriangle, ArrowRight, Minus, Plus } from "lucide-react";
import { AiFeatureIcon } from "@/components/ui/AiFeatureIcon";
import { useCart } from "@/context/CartContext";
import type { Product } from "@/data/products";
import { parseDimensions, productHasParsableSize, tileAreaSqft } from "@/lib/tile-planner";

const LKR_FORMATTER = new Intl.NumberFormat("en-LK", {
  style: "currency",
  currency: "LKR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function ProductDetailActions({ product }: { product: Product }) {
  const { items, addToCart } = useCart();
  const initialQty = product.stockSqft > 0 ? Math.min(10, product.stockSqft) : 1;
  const [qty, setQty] = useState(initialQty);
  const [qtyInput, setQtyInput] = useState(String(initialQty));
  const [justAdded, setJustAdded] = useState(false);
  const [hasAddedOnce, setHasAddedOnce] = useState(false);
  const [wastageApplied, setWastageApplied] = useState(false);
  const [stockNotice, setStockNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const addedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
  const inCartSqft = useMemo(
    () => items.find((i) => i.id === product.id)?.cartQuantitySqft ?? 0,
    [items, product.id]
  );

  const estimatedPieces = useMemo(() => {
    const parsed = parseDimensions(product.dimensions);
    if (!parsed) return null;
    const perTile = tileAreaSqft(parsed.widthMm, parsed.heightMm);
    if (perTile <= 0) return null;
    return {
      perTileSqft: perTile,
      pieces: Math.ceil(qty / perTile),
    };
  }, [product.dimensions, qty]);

  const applyQty = useCallback(
    (nextVal: number) => {
      if (isOutOfStock) return 1;
      const clamped = Math.max(1, Math.min(product.stockSqft, Math.round(nextVal)));
      if (nextVal > product.stockSqft) {
        showNotice(`Only ${product.stockSqft} sq\u00A0ft available in stock.`);
      }
      setQty(clamped);
      setQtyInput(String(clamped));
      return clamped;
    },
    [isOutOfStock, product.stockSqft, showNotice]
  );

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

  const handleToggleWastage = () => {
    const current = commitQtyDraft();
    if (!wastageApplied) {
      const withBuffer = Math.ceil(current * 1.1);
      applyQty(withBuffer);
      setWastageApplied(true);
    } else {
      const base = Math.max(1, Math.floor(current / 1.1));
      applyQty(base);
      setWastageApplied(false);
    }
  };

  const handleAddToCart = useCallback(() => {
    if (isOutOfStock || justAdded) return;

    const targetQty = commitQtyDraft();

    const added = addToCart(
      {
        id: product.id,
        name: product.name,
        image: product.image || "/tiles/floor_agaria.jpg",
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
        `Cannot add ${targetQty} sq\u00A0ft. You have ${inCartSqft} sq\u00A0ft in cart and warehouse stock is ${product.stockSqft} sq\u00A0ft.`
      );
      return;
    }

    setStockNotice(null);
    setJustAdded(true);
    setHasAddedOnce(true);
    if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    addedTimerRef.current = setTimeout(() => setJustAdded(false), 2000);
  }, [addToCart, commitQtyDraft, inCartSqft, product, isOutOfStock, justAdded, showNotice]);

  return (
    <div className="space-y-6 pt-4 border-t border-outline/20">
      {/* Price Calculation Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-3xl font-display font-bold text-on-surface">
            {LKR_FORMATTER.format(product.pricePerSqft * qty)}
          </span>
          <span className="text-xs text-on-surface-variant block mt-0.5">
            Total for {qty}&nbsp;sq&nbsp;ft (at {LKR_FORMATTER.format(product.pricePerSqft)}&nbsp;/&nbsp;sq&nbsp;ft)
          </span>
          {estimatedPieces && (
            <span className="text-[11px] font-medium text-on-surface-variant block mt-1">
              Approx. <strong className="text-on-surface">{estimatedPieces.pieces} tiles</strong>{" "}
              ({estimatedPieces.perTileSqft.toFixed(2)}&nbsp;sq&nbsp;ft/tile)
            </span>
          )}
        </div>

        {/* Stock status indicator */}
        <div className="shrink-0 flex flex-col items-end gap-1.5">
          {isOutOfStock ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 text-red-700 text-xs font-semibold whitespace-nowrap">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Out of Stock</span>
            </span>
          ) : product.stockSqft <= 100 ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-semibold whitespace-nowrap">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Low Stock: {product.stockSqft}&nbsp;sq&nbsp;ft left</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span>In Stock: {product.stockSqft}&nbsp;sq&nbsp;ft</span>
            </span>
          )}
          {inCartSqft > 0 && (
            <span className="text-[11px] font-semibold text-primary">
              In cart: {inCartSqft}&nbsp;sq&nbsp;ft
            </span>
          )}
        </div>
      </div>

      {/* Quantity & Add to Cart Controls */}
      {!isOutOfStock && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row md:flex-col xl:flex-row gap-3">
            <div className="flex items-center justify-between sm:justify-start md:justify-between xl:justify-start min-h-12 border border-outline rounded-xl bg-surface-container/40 px-2.5 py-1.5 shrink-0 gap-1">
              <label htmlFor="quantity" className="text-xs font-semibold text-on-surface-variant pl-1.5 mr-2 whitespace-nowrap">
                Qty (sq&nbsp;ft):
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setWastageApplied(false);
                    applyQty(qty - 1);
                  }}
                  disabled={qty <= 1 || justAdded}
                  aria-label="Decrease quantity"
                  className="min-h-10 min-w-10 inline-flex items-center justify-center rounded-lg hover:bg-surface-container text-on-surface disabled:opacity-40 transition-colors"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  id="quantity"
                  type="text"
                  inputMode="numeric"
                  value={qtyInput}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (!/^\d*$/.test(raw)) return;
                    setWastageApplied(false);
                    setQtyInput(raw);
                    if (raw) {
                      const parsed = parseInt(raw, 10);
                      if (parsed >= 1) {
                        setQty(Math.min(product.stockSqft, parsed));
                      } else {
                        setQty(1);
                      }
                    } else {
                      setQty(1);
                    }
                  }}
                  onBlur={() => {
                    commitQtyDraft();
                  }}
                  className="w-14 text-center font-bold text-sm bg-transparent outline-none text-on-surface"
                />
                <button
                  type="button"
                  onClick={() => {
                    setWastageApplied(false);
                    applyQty(qty + 1);
                  }}
                  disabled={qty >= product.stockSqft || justAdded}
                  aria-label="Increase quantity"
                  className="min-h-10 min-w-10 inline-flex items-center justify-center rounded-lg hover:bg-surface-container text-on-surface disabled:opacity-40 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={justAdded}
              className={`flex-1 min-h-12 flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl text-sm font-semibold uppercase tracking-wider transition-all duration-300 shadow-md ${
                justAdded
                  ? "bg-emerald-700 text-white"
                  : "bg-zinc-900 hover:bg-zinc-800 text-white"
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Added to Cart</span>
                </>
              ) : (
                <>
                  <ShoppingCart className="w-4 h-4" />
                  <span>Add to Cart</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleToggleWastage}
              aria-pressed={wastageApplied}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-colors ${
                wastageApplied
                  ? "bg-amber-50 border-amber-300 text-amber-900"
                  : "bg-surface border-outline/40 text-on-surface-variant hover:border-amber-700 hover:text-amber-800"
              }`}
            >
              <span>{wastageApplied ? "✓ +10% Cut Wastage Added" : "+ Add 10% Cut Wastage"}</span>
            </button>

            {(hasAddedOnce || inCartSqft > 0) && (
              <Link
                href="/cart"
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary hover:underline py-1.5"
              >
                <span>View Cart ({inCartSqft} sq ft)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          {stockNotice && (
            <p role="status" className="text-xs font-semibold text-[#9f403d]">
              {stockNotice}
            </p>
          )}
        </div>
      )}

      {/* Auxiliary Actions: Smart Planner & AI Finder */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2 gap-3 pt-2">
        {productHasParsableSize(product.dimensions) && (
          <Link
            href={`/planner?product=${encodeURIComponent(product.id)}`}
            className="flex items-center justify-between p-3.5 rounded-xl border border-outline/40 bg-surface-container/30 hover:bg-surface-container transition-all group"
          >
            <div className="flex items-center gap-2.5">
              <Calculator className="w-4 h-4 text-amber-800" />
              <span className="text-xs font-semibold text-on-surface">Plan Room &amp; Cuts</span>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-on-surface-variant group-hover:translate-x-1 transition-transform" />
          </Link>
        )}

        <Link
          href="/visual-search"
          className="flex items-center justify-between p-3.5 rounded-xl border border-amber-700/30 bg-amber-500/5 hover:bg-amber-500/10 transition-all group"
        >
          <div className="flex items-center gap-2.5">
            <AiFeatureIcon className="w-4 h-4 text-amber-800" />
            <span className="text-xs font-semibold text-amber-900">Find Similar with AI</span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-amber-800 group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </div>
  );
}
