import { roomAreaMm2, roomPolygon } from "./geometry";
import { layoutTiles } from "./layout";
import { packCuts } from "./packCuts";
import { tileAreaSqft } from "./units";
import type { LayoutParams, PlannerResult, RoomMm } from "./types";

export const MAX_BREAKAGE_BUFFER = 0.2;

export function computeFromMm(
  room: RoomMm,
  tileWidthMm: number,
  tileHeightMm: number,
  groutMm: number,
  pattern: LayoutParams["pattern"],
  offsetXMm: number,
  offsetYMm: number,
  rotate: boolean,
  breakageBuffer: number
): PlannerResult {
  const safeGrout = Number.isFinite(groutMm) ? Math.max(0, groutMm) : 0;
  const safeOffsetX = Number.isFinite(offsetXMm) ? offsetXMm : 0;
  const safeOffsetY = Number.isFinite(offsetYMm) ? offsetYMm : 0;
  const safeBufferInput = Number.isFinite(breakageBuffer) ? breakageBuffer : 0;

  const tiles = layoutTiles(room, {
    tileWidthMm,
    tileHeightMm,
    groutMm: safeGrout,
    pattern,
    offsetXMm: safeOffsetX,
    offsetYMm: safeOffsetY,
  });

  const { packedCutTiles, pairedCutIds } = packCuts(tiles, tileWidthMm, tileHeightMm);
  const fullCount = tiles.filter((t) => t.kind === "full").length;
  const cutCount = tiles.length - fullCount;
  const physicalTiles = fullCount + packedCutTiles;
  const tileMm2 = tileWidthMm * tileHeightMm;
  const usedTileAreaMm2 = tiles.reduce((sum, t) => sum + t.usedArea, 0);
  const purchasedTileAreaMm2 = physicalTiles * tileMm2;
  const roomMm2 = roomAreaMm2(room);
  const wastePct =
    purchasedTileAreaMm2 > 0
      ? Math.max(0, (purchasedTileAreaMm2 - usedTileAreaMm2) / purchasedTileAreaMm2)
      : 0;
  const areaSqft = tileAreaSqft(tileWidthMm, tileHeightMm);
  const buffer = Math.min(MAX_BREAKAGE_BUFFER, Math.max(0, safeBufferInput));
  const recommendedSqft =
    physicalTiles > 0 ? Math.ceil(physicalTiles * areaSqft * (1 + buffer)) : 0;
  const pitchXMm = tileWidthMm + safeGrout;
  const pitchYMm = tileHeightMm + safeGrout;

  return {
    ok: true,
    tiles,
    room,
    roomPolygon: roomPolygon(room),
    tileWidthMm,
    tileHeightMm,
    pitchXMm,
    pitchYMm,
    offsetXMm: ((safeOffsetX % pitchXMm) + pitchXMm) % pitchXMm,
    offsetYMm: ((safeOffsetY % pitchYMm) + pitchYMm) % pitchYMm,
    rotate,
    fullCount,
    cutCount,
    packedCutTiles,
    physicalTiles,
    usedTileAreaMm2,
    purchasedTileAreaMm2,
    roomAreaMm2: roomMm2,
    wastePct,
    tileAreaSqft: areaSqft,
    recommendedSqft,
    pairedCutIds,
  };
}
