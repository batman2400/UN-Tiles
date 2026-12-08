import { minimizeWaste } from "./optimize";
import { parseDimensions } from "./parseDimensions";
import type { Pattern, PlannerResult, RoomMm } from "./types";

/** Minimum waste-percentage-point improvement to surface a suggestion. */
const MIN_WASTE_REDUCTION_PP = 3;
/** Maximum number of candidates to return. */
const MAX_RESULTS = 3;
const MAX_CANDIDATE_GRID = 20_000;

export type BestFitCandidate = {
  productId: string;
  productName: string;
  dimensions: string;
  image: string;
  category: string;
  pricePerSqft: number;
  tileWidthMm: number;
  tileHeightMm: number;
  wastePct: number;
  recommendedSqft: number;
  physicalTiles: number;
  estimatedCost: number;
  savingsVsCurrent: number;
  wasteReduction: number;
  /** Optimized offset/rotation from minimizeWaste – apply on switch. */
  offsetXMm: number;
  offsetYMm: number;
  rotate: boolean;
};

export type CatalogEntry = {
  id: string;
  name: string;
  dimensions: string;
  image: string;
  category: string;
  categorySlug?: string;
  pricePerSqft: number;
  stockSqft?: number;
};

export type BestFitParams = {
  room: RoomMm;
  groutMm: number;
  pattern: Pattern;
  breakageBuffer: number;
  currentProductId: string;
  currentCategorySlug?: string;
  currentTileWidthMm: number;
  currentTileHeightMm: number;
  catalog: CatalogEntry[];
  currentWastePct: number;
  currentCost: number;
};

/**
 * Scan every plannable tile in the catalog against the given room,
 * cache layout optimization once per distinct physical tile dimension,
 * and return the top in-stock alternatives that meaningfully reduce waste.
 */
export function findBestFitTiles(params: BestFitParams): BestFitCandidate[] {
  const {
    room,
    groutMm,
    pattern,
    breakageBuffer,
    currentProductId,
    currentCategorySlug,
    currentTileWidthMm,
    currentTileHeightMm,
    catalog,
    currentWastePct,
    currentCost,
  } = params;

  const currentMin = Math.min(currentTileWidthMm, currentTileHeightMm);
  const currentMax = Math.max(currentTileWidthMm, currentTileHeightMm);

  const optimizedBySize = new Map<string, PlannerResult | null>();
  const bestPerSizeFormat = new Map<string, BestFitCandidate>();

  for (const entry of catalog) {
    if (entry.id === currentProductId) continue;

    // Skip explicitly out-of-stock tiles
    if (entry.stockSqft !== undefined && entry.stockSqft <= 0) continue;

    if (
      currentCategorySlug &&
      entry.categorySlug &&
      entry.categorySlug !== currentCategorySlug
    ) {
      continue;
    }

    const size = parseDimensions(entry.dimensions);
    if (!size) continue;

    const candMin = Math.min(size.widthMm, size.heightMm);
    const candMax = Math.max(size.widthMm, size.heightMm);

    // Strictly skip tiles of the same physical dimensions
    if (candMin === currentMin && candMax === currentMax) continue;

    const sizeKey = `${candMin}x${candMax}`;
    let best = optimizedBySize.get(sizeKey);

    if (best === undefined) {
      const square = size.widthMm === size.heightMm;
      const orientations: [number, number][] = square
        ? [[size.widthMm, size.heightMm]]
        : [
            [size.widthMm, size.heightMm],
            [size.heightMm, size.widthMm],
          ];

      const withinLimit = orientations.some(([w, h]) => {
        const cols = Math.ceil(room.width / w) + 2;
        const rows = Math.ceil(room.height / h) + 2;
        return cols * rows <= MAX_CANDIDATE_GRID;
      });

      if (!withinLimit) {
        optimizedBySize.set(sizeKey, null);
        continue;
      }

      best = minimizeWaste({
        room,
        tileWidthMm: size.widthMm,
        tileHeightMm: size.heightMm,
        groutMm,
        pattern,
        allowRotate: !square,
        breakageBuffer,
      });
      optimizedBySize.set(sizeKey, best);
    }

    if (!best) continue;

    // If stockSqft is known, ensure candidate can fulfill the recommended square footage
    if (entry.stockSqft !== undefined && entry.stockSqft < best.recommendedSqft) {
      continue;
    }

    const wasteReduction =
      Math.round(currentWastePct * 1000) / 10 -
      Math.round(best.wastePct * 1000) / 10;

    if (wasteReduction < MIN_WASTE_REDUCTION_PP) continue;

    const estimatedCost = best.recommendedSqft * entry.pricePerSqft;

    const candidate: BestFitCandidate = {
      productId: entry.id,
      productName: entry.name,
      dimensions: entry.dimensions,
      image: entry.image,
      category: entry.category,
      pricePerSqft: entry.pricePerSqft,
      tileWidthMm: size.widthMm,
      tileHeightMm: size.heightMm,
      wastePct: best.wastePct,
      recommendedSqft: best.recommendedSqft,
      physicalTiles: best.physicalTiles,
      estimatedCost,
      savingsVsCurrent: currentCost - estimatedCost,
      wasteReduction,
      offsetXMm: best.offsetXMm,
      offsetYMm: best.offsetYMm,
      rotate: best.rotate,
    };

    const existing = bestPerSizeFormat.get(sizeKey);

    if (
      !existing ||
      candidate.wastePct < existing.wastePct ||
      (candidate.wastePct === existing.wastePct && candidate.estimatedCost < existing.estimatedCost)
    ) {
      bestPerSizeFormat.set(sizeKey, candidate);
    }
  }

  const candidates = Array.from(bestPerSizeFormat.values());

  candidates.sort((a, b) => {
    if (a.wastePct !== b.wastePct) return a.wastePct - b.wastePct;
    return a.estimatedCost - b.estimatedCost;
  });

  return candidates.slice(0, MAX_RESULTS);
}
