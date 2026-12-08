"use client";

import Link from "next/link";
import { ArrowRight, Check, ShoppingCart } from "lucide-react";
import type { PlannerResult } from "@/lib/tile-planner";
import { mm2ToSqft } from "@/lib/tile-planner";

function formatPrice(amount: number): string {
  return new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-gray-50 border border-gray-100 px-3 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">{label}</p>
      <p className="text-sm font-bold text-zinc-900 tabular-nums">{value}</p>
    </div>
  );
}

export function ResultsPanel({
  result,
  productId,
  dimensionsLabel,
  pricePerSqft,
  stockSqft,
  inCartSqft = 0,
  breakageBuffer = 0,
  onAddToCart,
  justAdded,
  disabledReason,
}: {
  result: PlannerResult;
  productId?: string;
  dimensionsLabel?: string;
  pricePerSqft: number;
  stockSqft: number;
  inCartSqft?: number;
  breakageBuffer?: number;
  onAddToCart: () => void;
  justAdded: boolean;
  disabledReason: string | null;
}) {
  const roomSqft = mm2ToSqft(result.roomAreaMm2);
  const wastePct = Math.round(result.wastePct * 1000) / 10;
  const total = result.recommendedSqft * pricePerSqft;
  const overStock = result.recommendedSqft > stockSqft;
  const tilesToBuy =
    result.tileAreaSqft > 0
      ? Math.max(result.physicalTiles, Math.ceil(result.recommendedSqft / result.tileAreaSqft))
      : result.physicalTiles;
  const spareTiles = Math.max(0, tilesToBuy - result.physicalTiles);

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 space-y-4">
      {/* ── Hero summary ── */}
      <div className="rounded-xl bg-amber-500/8 border border-amber-500/25 px-4 py-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-800 mb-1">
              Recommended to buy
            </p>
            <p className="text-2xl sm:text-3xl font-display font-bold text-zinc-900 tabular-nums">
              {result.recommendedSqft} sq ft
            </p>
            <p className="text-xs text-gray-600 mt-0.5">
              {tilesToBuy} tiles total
              {spareTiles > 0
                ? ` (incl. ${spareTiles} spare tile${spareTiles > 1 ? "s" : ""} for ${Math.round(breakageBuffer * 100)}% buffer)`
                : ""}
              {dimensionsLabel ? ` · ${dimensionsLabel}` : ""}
            </p>
          </div>
          {productId && (
            <Link
              href={`/collections/${encodeURIComponent(productId)}`}
              className="text-xs font-semibold text-amber-900 hover:underline inline-flex items-center gap-1"
            >
              <span>View Tile Details</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        <div className="flex items-end justify-between gap-3 pt-1">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-gray-500">
              Estimated total ({result.recommendedSqft} × {formatPrice(pricePerSqft)})
            </p>
            <p className="text-xl font-display font-bold text-zinc-900">{formatPrice(total)}</p>
          </div>
          {overStock && (
            <p className="text-xs text-[#9f403d] font-medium text-right">
              Only {stockSqft} sq ft in stock
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onAddToCart}
          disabled={Boolean(disabledReason) || justAdded}
          className={`w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-xl text-xs font-semibold uppercase tracking-widest transition-colors ${
            justAdded
              ? "bg-emerald-700 text-white"
              : disabledReason
              ? "bg-gray-100 text-gray-500 cursor-not-allowed"
              : "bg-zinc-900 text-white hover:bg-zinc-800"
          }`}
        >
          {justAdded ? (
            <>
              <Check className="w-4 h-4" />
              Added to cart
            </>
          ) : (
            <>
              <ShoppingCart className="w-4 h-4" />
              Add {result.recommendedSqft} sq ft to cart
            </>
          )}
        </button>

        {inCartSqft > 0 && (
          <div className="flex items-center justify-between text-xs pt-1">
            <span className="text-gray-600 font-medium">
              Currently in cart: <strong className="text-zinc-900">{inCartSqft} sq ft</strong>
            </span>
            <Link
              href="/cart"
              className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-amber-900 hover:underline"
            >
              <span>View Cart</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {disabledReason && !justAdded && (
          <p className="text-xs text-[#9f403d]">{disabledReason}</p>
        )}
      </div>

      {/* ── Detailed stats ── */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-gray-500 mb-2">
          Layout breakdown
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <Stat label="Room area" value={`${roomSqft.toFixed(1)} sq ft`} />
          <Stat label="Uncut tiles" value={String(result.fullCount)} />
          <Stat label="Cut pieces" value={String(result.cutCount)} />
          <Stat label="Layout tiles" value={String(result.physicalTiles)} />
          <Stat label="Cut waste" value={`${wastePct}%`} />
          <Stat label="Tiles to buy" value={`${tilesToBuy} (${result.recommendedSqft} ft²)`} />
        </div>
      </div>

      <p className="text-[11px] text-gray-500 leading-relaxed">
        Estimate only. Cut pairing reuses leftover strips from the same tile where they fit (with 2 mm blade kerf).
        {result.room.curve
          ? " Curved-edge cuts require individual tiles and are not paired from off-cuts."
          : ""}
        {" "}Pattern matching, site cuts, and breakage can change the quantity you actually need.
      </p>
    </div>
  );
}
