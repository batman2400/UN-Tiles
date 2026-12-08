"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import { Check, Loader2, ShoppingCart, Sparkles } from "lucide-react";
import type { Product } from "@/data/products";
import { useCart } from "@/context/CartContext";
import type { BestFitCandidate } from "@/lib/tile-planner";
import {
  findBestFitTiles,
  maxSideCurveDepth,
  minimizeWaste,
  parseDimensions,
  planRoom,
  productHasParsableSize,
  roomFromInput,
  type CurveDepths,
  type CurveSide,
  type LengthUnit,
  type NotchCorner,
  type Pattern,
  type RoomShape,
} from "@/lib/tile-planner";
import { BestFitSuggestion } from "@/components/planner/BestFitSuggestion";
import { LayoutCanvas } from "@/components/planner/LayoutCanvas";
import { ProductPicker } from "@/components/planner/ProductPicker";
import { ResultsPanel } from "@/components/planner/ResultsPanel";
import { RoomInputs } from "@/components/planner/RoomInputs";

function roundTo(n: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

function convertLength(value: number, from: LengthUnit, to: LengthUnit): number {
  if (from === to) return value;
  if (!Number.isFinite(value)) return value;
  return from === "ft" ? roundTo(value * 0.3048, 3) : roundTo(value / 0.3048, 2);
}

const LKR_FORMATTER = new Intl.NumberFormat("en-LK", {
  style: "currency",
  currency: "LKR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function PlannerClient({
  products,
  initialProductId,
}: {
  products: Product[];
  initialProductId?: string;
}) {
  const { addToCart, items } = useCart();
  const searchParams = useSearchParams();

  const plannable = useMemo(
    () => products.filter((p) => productHasParsableSize(p.dimensions)),
    [products]
  );

  const urlProduct = initialProductId || searchParams.get("product") || "";
  const defaultId =
    (urlProduct && plannable.some((p) => p.id === urlProduct) ? urlProduct : null) ??
    plannable[0]?.id ??
    null;

  const [selectedId, setSelectedId] = useState<string | null>(defaultId);

  const queryProduct = searchParams.get("product");
  useEffect(() => {
    if (queryProduct && plannable.some((p) => p.id === queryProduct)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedId(queryProduct);
    }
  }, [queryProduct, plannable]);

  const [shape, setShape] = useState<RoomShape>("rectangle");
  const [unit, setUnit] = useState<LengthUnit>("ft");
  const [roomWidth, setRoomWidth] = useState(10);
  const [roomHeight, setRoomHeight] = useState(12);
  const [notchWidth, setNotchWidth] = useState(4);
  const [notchHeight, setNotchHeight] = useState(4);
  const [notchCorner, setNotchCorner] = useState<NotchCorner>("NW");
  const [curveSides, setCurveSides] = useState<CurveSide[]>(["N"]);
  const [curveDepths, setCurveDepths] = useState<Record<CurveSide, number>>({
    N: 3,
    S: 3,
    W: 3,
    E: 3,
  });
  const [groutMm, setGroutMm] = useState(2);
  const [pattern, setPattern] = useState<Pattern>("straight");
  const [rotate, setRotate] = useState(false);
  const [offsetXMm, setOffsetXMm] = useState(0);
  const [offsetYMm, setOffsetYMm] = useState(0);
  const [breakageBuffer, setBreakageBuffer] = useState(0.05);
  const bufferTouchedRef = useRef(false);
  const [justAdded, setJustAdded] = useState(false);
  const [cartNotice, setCartNotice] = useState<string | null>(null);
  const [optimizeFeedback, setOptimizeFeedback] = useState<string | null>(null);

  const justAddedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const optimizeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (justAddedTimerRef.current) clearTimeout(justAddedTimerRef.current);
      if (optimizeTimerRef.current) clearTimeout(optimizeTimerRef.current);
    };
  }, []);

  const selected = plannable.find((p) => p.id === selectedId) ?? null;
  const tileSize = selected ? parseDimensions(selected.dimensions) : null;
  const canRotate = Boolean(tileSize && tileSize.widthMm !== tileSize.heightMm);

  const tileWidthMm = tileSize?.widthMm ?? 0;
  const tileHeightMm = tileSize?.heightMm ?? 0;
  const safeGroutMm = Number.isFinite(groutMm) ? Math.max(0, groutMm) : 0;

  // Keep offsets wrapped cleanly inside active pitch whenever rotate/grout/tile changes
  const activeTileW = canRotate && rotate ? tileHeightMm : tileWidthMm;
  const activeTileH = canRotate && rotate ? tileWidthMm : tileHeightMm;
  const activePitchX = Math.max(1, activeTileW + safeGroutMm);
  const activePitchY = Math.max(1, activeTileH + safeGroutMm);
  const normalizedOffsetX = ((offsetXMm % activePitchX) + activePitchX) % activePitchX;
  const normalizedOffsetY = ((offsetYMm % activePitchY) + activePitchY) % activePitchY;

  const activeCurveDepths = useMemo<CurveDepths>(() => {
    const out: CurveDepths = {};
    for (const side of curveSides) {
      out[side] = Number.isFinite(curveDepths[side]) ? curveDepths[side] : 0;
    }
    return out;
  }, [curveSides, curveDepths]);

  const plannerInput = useMemo(() => {
    if (tileWidthMm < 1 || tileHeightMm < 1) return null;
    return {
      tileWidthMm,
      tileHeightMm,
      roomWidth: Number.isFinite(roomWidth) ? roomWidth : 0,
      roomHeight: Number.isFinite(roomHeight) ? roomHeight : 0,
      unit,
      shape,
      notchWidth: Number.isFinite(notchWidth) ? notchWidth : 0,
      notchHeight: Number.isFinite(notchHeight) ? notchHeight : 0,
      notchCorner,
      curveDepths: activeCurveDepths,
      groutMm: safeGroutMm,
      pattern,
      rotate: canRotate && rotate,
      offsetXMm: normalizedOffsetX,
      offsetYMm: normalizedOffsetY,
      breakageBuffer,
    };
  }, [
    tileWidthMm,
    tileHeightMm,
    roomWidth,
    roomHeight,
    unit,
    shape,
    notchWidth,
    notchHeight,
    notchCorner,
    activeCurveDepths,
    safeGroutMm,
    pattern,
    rotate,
    canRotate,
    normalizedOffsetX,
    normalizedOffsetY,
    breakageBuffer,
  ]);

  const output = useMemo(
    () => (plannerInput ? planRoom(plannerInput) : null),
    [plannerInput]
  );
  const result = output?.ok ? output : null;
  const error = output && !output.ok ? output.error : null;

  const handleSelect = useCallback((id: string) => {
    setSelectedId(id);
    setOffsetXMm(0);
    setOffsetYMm(0);
    setRotate(false);
    setJustAdded(false);
    setCartNotice(null);
    setOptimizeFeedback(null);
    const params = new URLSearchParams(window.location.search);
    params.set("product", id);
    window.history.replaceState(null, "", `/planner?${params.toString()}`);
  }, []);

  /** Switch from Smart Size Optimization – apply the optimized offsets/rotation. */
  const handleSwitchTile = useCallback((candidate: BestFitCandidate) => {
    setSelectedId(candidate.productId);
    setOffsetXMm(candidate.offsetXMm);
    setOffsetYMm(candidate.offsetYMm);
    setRotate(candidate.rotate);
    setJustAdded(false);
    setCartNotice(null);
    setOptimizeFeedback(null);
    const params = new URLSearchParams(window.location.search);
    params.set("product", candidate.productId);
    window.history.replaceState(null, "", `/planner?${params.toString()}`);
  }, []);

  const handleShape = useCallback((next: RoomShape) => {
    setShape(next);
    if (!bufferTouchedRef.current) {
      setBreakageBuffer(next === "curved" ? 0.15 : 0.05);
    }
  }, []);

  const handleCurveDepth = useCallback((side: CurveSide, value: number) => {
    setCurveDepths((prev) => ({ ...prev, [side]: value }));
  }, []);

  const handleToggleCurveSide = useCallback(
    (side: CurveSide) => {
      const exists = curveSides.includes(side);
      if (exists && curveSides.length <= 1) return;
      const nextSides = exists ? curveSides.filter((s) => s !== side) : [...curveSides, side];
      setCurveSides(nextSides);
      if (!exists) {
        const otherDepths: CurveDepths = {};
        for (const s of curveSides) {
          otherDepths[s] = curveDepths[s];
        }
        const limit = maxSideCurveDepth(roomWidth, roomHeight, side, otherDepths);
        const curr = curveDepths[side];
        if (limit > 0 && (!Number.isFinite(curr) || curr <= 0 || curr > limit)) {
          setCurveDepths((prev) => ({
            ...prev,
            [side]: Math.max(0.1, Math.floor(Math.min(limit, 3) * 100) / 100),
          }));
        }
      }
    },
    [curveSides, curveDepths, roomWidth, roomHeight]
  );

  const handleBuffer = useCallback((next: number) => {
    bufferTouchedRef.current = true;
    setBreakageBuffer(next);
  }, []);

  const handleUnit = useCallback(
    (next: LengthUnit) => {
      setRoomWidth((w) => convertLength(w, unit, next));
      setRoomHeight((h) => convertLength(h, unit, next));
      setNotchWidth((w) => convertLength(w, unit, next));
      setNotchHeight((h) => convertLength(h, unit, next));
      setCurveDepths((prev) => ({
        N: convertLength(prev.N, unit, next),
        S: convertLength(prev.S, unit, next),
        W: convertLength(prev.W, unit, next),
        E: convertLength(prev.E, unit, next),
      }));
      setUnit(next);
    },
    [unit]
  );

  const handleApplyPreset = useCallback(
    (presetWidthFt: number, presetHeightFt: number) => {
      setShape("rectangle");
      if (!bufferTouchedRef.current) {
        setBreakageBuffer(0.05);
      }
      setRoomWidth(unit === "ft" ? presetWidthFt : roundTo(presetWidthFt * 0.3048, 2));
      setRoomHeight(unit === "ft" ? presetHeightFt : roundTo(presetHeightFt * 0.3048, 2));
      setCartNotice(null);
      setOptimizeFeedback(null);
    },
    [unit]
  );

  const handleMinimizeWaste = useCallback(() => {
    if (!plannerInput || tileWidthMm < 1 || tileHeightMm < 1 || !output?.ok) return;
    const room = roomFromInput(plannerInput);
    if (!room) return;
    const beforeTiles = output.physicalTiles;
    const beforeWaste = Math.round(output.wastePct * 1000) / 10;

    const best = minimizeWaste({
      room,
      tileWidthMm,
      tileHeightMm,
      groutMm: plannerInput.groutMm,
      pattern,
      allowRotate: canRotate,
      breakageBuffer,
    });

    setRotate(best.rotate);
    setOffsetXMm(best.offsetXMm);
    setOffsetYMm(best.offsetYMm);

    const savedTiles = beforeTiles - best.physicalTiles;
    const afterWaste = Math.round(best.wastePct * 1000) / 10;
    const msg =
      savedTiles > 0
        ? `Optimized! Saved ${savedTiles} tile${savedTiles > 1 ? "s" : ""} (waste ${beforeWaste}% → ${afterWaste}%).`
        : afterWaste < beforeWaste
        ? `Layout refined (waste ${beforeWaste}% → ${afterWaste}%).`
        : "Your current layout is already optimal for this room.";

    setOptimizeFeedback(msg);
    if (optimizeTimerRef.current) clearTimeout(optimizeTimerRef.current);
    optimizeTimerRef.current = setTimeout(() => setOptimizeFeedback(null), 5000);
  }, [plannerInput, tileWidthMm, tileHeightMm, pattern, canRotate, breakageBuffer, output]);

  const inCart = items.find((i) => i.id === selected?.id)?.cartQuantitySqft ?? 0;
  const recommended = result?.recommendedSqft ?? 0;
  let disabledReason: string | null = null;
  if (!selected || !result) disabledReason = "Choose a tile and a valid room to add to cart.";
  else if (selected.stockSqft <= 0) disabledReason = "This tile is out of stock.";
  else if (recommended <= 0) disabledReason = "Nothing to add for this layout.";
  else if (recommended > selected.stockSqft) {
    disabledReason = `Only ${selected.stockSqft} sq ft available in stock.`;
  } else if (inCart + recommended > selected.stockSqft) {
    disabledReason = `Cart already has ${inCart} sq ft. Only ${selected.stockSqft} sq ft in stock.`;
  }

  const handleAddToCart = useCallback(() => {
    if (!selected || !result || recommended <= 0) return;
    const added = addToCart(
      {
        id: selected.id,
        name: selected.name,
        image: selected.image || "/tiles/floor_agaria.jpg",
        category: selected.category,
        price_per_sqft: selected.pricePerSqft,
        stockSqft: selected.stockSqft,
        dimensions: selected.dimensions,
        finish: selected.finish,
      },
      recommended
    );
    if (!added) {
      setCartNotice(
        `Cannot add more to cart. You may have reached the maximum available stock of ${selected.stockSqft} sq\u00A0ft.`
      );
      return;
    }
    setCartNotice(null);
    setJustAdded(true);
    if (justAddedTimerRef.current) clearTimeout(justAddedTimerRef.current);
    justAddedTimerRef.current = setTimeout(() => setJustAdded(false), 1800);
  }, [addToCart, recommended, result, selected]);

  // Decouple room geometry from active tile offsets/rotation so slider drags do NOT re-run catalog optimization
  const roomForBestFit = useMemo(() => {
    if (!plannerInput) return null;
    return roomFromInput(plannerInput);
  }, [
    // eslint-disable-next-line react-hooks/exhaustive-deps
    plannerInput?.roomWidth,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    plannerInput?.roomHeight,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    plannerInput?.unit,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    plannerInput?.shape,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    plannerInput?.notchWidth,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    plannerInput?.notchHeight,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    plannerInput?.notchCorner,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    plannerInput?.curveDepths,
  ]);

  const bestFitBaseCandidates = useMemo(() => {
    if (!roomForBestFit || !selected || tileWidthMm < 1 || tileHeightMm < 1) return [];
    return findBestFitTiles({
      room: roomForBestFit,
      groutMm: safeGroutMm,
      pattern,
      breakageBuffer,
      currentProductId: selected.id,
      currentCategorySlug: selected.categorySlug,
      currentTileWidthMm: tileWidthMm,
      currentTileHeightMm: tileHeightMm,
      catalog: plannable.map((p) => ({
        id: p.id,
        name: p.name,
        dimensions: p.dimensions,
        image: p.image,
        category: p.category,
        categorySlug: p.categorySlug,
        pricePerSqft: p.pricePerSqft,
        stockSqft: p.stockSqft,
      })),
      currentWastePct: 1, // filter against actual wastePct below without re-running optimize on offset drags
      currentCost: 0,
    });
  }, [
    roomForBestFit,
    selected,
    tileWidthMm,
    tileHeightMm,
    safeGroutMm,
    pattern,
    breakageBuffer,
    plannable,
  ]);

  const bestFitCandidates = useMemo(() => {
    if (!result || !selected) return [];
    const currentCost = result.recommendedSqft * selected.pricePerSqft;
    const currentWasteRounded = Math.round(result.wastePct * 1000) / 10;

    return bestFitBaseCandidates
      .map((c) => {
        const wasteReduction = currentWasteRounded - Math.round(c.wastePct * 1000) / 10;
        return {
          ...c,
          wasteReduction,
          savingsVsCurrent: currentCost - c.estimatedCost,
        };
      })
      .filter((c) => c.wasteReduction >= 3);
  }, [bestFitBaseCandidates, result, selected]);

  const estimatedTotalLkr = result && selected ? result.recommendedSqft * selected.pricePerSqft : 0;

  return (
    <div className="flex flex-col min-h-screen pb-24 lg:pb-0">
      <section className="relative min-h-[220px] sm:min-h-[300px] flex items-end bg-zinc-900 overflow-hidden pt-24 sm:pt-28">
        <Image
          src="/images/contact_hero_v6.jpg"
          alt="UN Tiles Smart Room Planner showroom background"
          fill
          sizes="100vw"
          className="object-cover opacity-70"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/40 to-black/80" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pb-6 sm:pb-10 w-full">
          <p className="text-xs uppercase tracking-[0.2em] text-amber-300 font-semibold mb-2">
            Smart Tile Planner
          </p>
          <h1 className="text-2xl sm:text-4xl md:text-5xl font-display font-bold tracking-tight text-white mb-2 sm:mb-3">
            Plan the room. Cut the waste.
          </h1>
          <p className="text-white/80 text-xs sm:text-sm max-w-2xl">
            Lay a catalog tile over a rectangle, L-shaped, or curved room, see full tiles versus cuts, and add the exact square footage to your cart.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 w-full py-6 sm:py-10">
        {plannable.length === 0 ? (
          <p className="text-sm text-gray-500">
            No catalog tiles have a numeric size yet, so the planner cannot run.
          </p>
        ) : (
          <div className="flex flex-col lg:flex-row gap-6 lg:gap-10">
            <aside className="w-full lg:w-80 xl:w-96 shrink-0">
              <div className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto [scrollbar-width:thin] rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 space-y-4 shadow-sm">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2">
                    Tile
                  </p>
                  <ProductPicker
                    products={plannable}
                    selectedId={selectedId}
                    onSelect={handleSelect}
                  />
                </div>
                <RoomInputs
                  shape={shape}
                  unit={unit}
                  roomWidth={roomWidth}
                  roomHeight={roomHeight}
                  notchWidth={notchWidth}
                  notchHeight={notchHeight}
                  notchCorner={notchCorner}
                  curveSides={curveSides}
                  curveDepths={curveDepths}
                  groutMm={groutMm}
                  pattern={pattern}
                  rotate={canRotate && rotate}
                  canRotate={canRotate}
                  offsetXMm={normalizedOffsetX}
                  offsetYMm={normalizedOffsetY}
                  pitchXMm={result?.pitchXMm ?? activePitchX}
                  pitchYMm={result?.pitchYMm ?? activePitchY}
                  breakageBuffer={breakageBuffer}
                  onShape={handleShape}
                  onUnit={handleUnit}
                  onRoomWidth={setRoomWidth}
                  onRoomHeight={setRoomHeight}
                  onNotchWidth={setNotchWidth}
                  onNotchHeight={setNotchHeight}
                  onNotchCorner={setNotchCorner}
                  onCurveDepth={handleCurveDepth}
                  onToggleCurveSide={handleToggleCurveSide}
                  onGrout={setGroutMm}
                  onPattern={setPattern}
                  onRotate={setRotate}
                  onOffsetX={setOffsetXMm}
                  onOffsetY={setOffsetYMm}
                  onBuffer={handleBuffer}
                  onMinimizeWaste={handleMinimizeWaste}
                  onApplyPreset={handleApplyPreset}
                  canMinimize={Boolean(result)}
                />
              </div>
            </aside>

            <div id="planner-preview" className="flex-1 min-w-0 space-y-5">
              {error && (
                <p role="alert" className="rounded-xl border border-[#9f403d]/30 bg-[#9f403d]/8 px-4 py-3 text-sm text-[#9f403d]">
                  {error}
                </p>
              )}

              {/* Quick Optimize Bar */}
              {result && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
                  <div className="text-xs text-gray-600">
                    <span className="font-semibold text-zinc-900">
                      {result.physicalTiles} physical tiles
                    </span>{" "}
                    {result.cutCount === 0
                      ? `(${result.fullCount} full)`
                      : result.packedCutTiles < result.cutCount
                        ? `(${result.fullCount} full + ${result.cutCount} cut pieces from ${result.packedCutTiles} ${result.packedCutTiles === 1 ? "tile" : "tiles"})`
                        : `(${result.fullCount} full + ${result.cutCount} cut)`}{" "}
                    &middot;{" "}
                    <span className="font-semibold text-amber-800">
                      {Math.round(result.wastePct * 1000) / 10}% cut waste
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleMinimizeWaste}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-amber-900 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Auto-Optimize Layout</span>
                  </button>
                </div>
              )}

              {optimizeFeedback && (
                <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
                  {optimizeFeedback}
                </p>
              )}

              <LayoutCanvas
                result={result}
                widthLabel={Number.isFinite(roomWidth) && roomWidth > 0 ? `${roomWidth} ${unit}` : undefined}
                heightLabel={Number.isFinite(roomHeight) && roomHeight > 0 ? `${roomHeight} ${unit}` : undefined}
                unit={unit}
              />

              {cartNotice && (
                <p role="status" className="rounded-xl border border-[#9f403d]/30 bg-[#9f403d]/8 px-4 py-3 text-xs font-semibold text-[#9f403d]">
                  {cartNotice}
                </p>
              )}

              {result && selected && (
                <ResultsPanel
                  result={result}
                  productId={selected.id}
                  dimensionsLabel={selected.dimensions}
                  pricePerSqft={selected.pricePerSqft}
                  stockSqft={selected.stockSqft}
                  inCartSqft={inCart}
                  breakageBuffer={breakageBuffer}
                  onAddToCart={handleAddToCart}
                  justAdded={justAdded}
                  disabledReason={disabledReason}
                />
              )}

              {result && bestFitCandidates.length > 0 && (
                <BestFitSuggestion
                  candidates={bestFitCandidates}
                  currentWastePct={result.wastePct}
                  onSwitchTile={handleSwitchTile}
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Sticky Mobile Summary Bar */}
      {result && selected && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.08)] flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block truncate">
              {result.recommendedSqft} sq ft &middot; {result.physicalTiles} tiles
            </span>
            <span className="font-mono text-sm sm:text-base font-bold text-zinc-900 truncate block">
              {LKR_FORMATTER.format(estimatedTotalLkr)}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="#planner-preview"
              className="px-3 py-2.5 rounded-xl border border-gray-200 text-[11px] font-bold uppercase tracking-wider text-zinc-800 hover:bg-gray-50"
            >
              Preview
            </a>
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={Boolean(disabledReason) || justAdded}
              className={`px-4 py-2.5 rounded-xl text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 ${
                justAdded
                  ? "bg-emerald-700 text-white"
                  : disabledReason
                  ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                  : "bg-zinc-900 text-white"
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span>Add</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function PlannerLoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <Loader2 className="w-7 h-7 animate-spin text-amber-700" />
    </div>
  );
}
