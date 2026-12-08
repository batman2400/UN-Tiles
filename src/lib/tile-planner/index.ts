import { computeFromMm } from "./compute";
import { maxCurveDepth } from "./geometry";
import { toMm } from "./units";
import type { CurveSide, PlanOutput, PlannerInput, RoomMm } from "./types";

export { MAX_BREAKAGE_BUFFER } from "./compute";
export { parseDimensions, productHasParsableSize } from "./parseDimensions";
export { minimizeWaste } from "./optimize";
export { findBestFitTiles } from "./bestFit";
export { mm2ToSqft, tileAreaSqft, toMm } from "./units";
export { maxCurveDepth, polygonToPath, roomPolygon } from "./geometry";
export type { BestFitCandidate } from "./bestFit";
export type {
  CurveSide,
  LengthUnit,
  NotchCorner,
  Pattern,
  PlanOutput,
  PlannerFailure,
  PlannerInput,
  PlannerResult,
  PlacedTile,
  Point,
  RoomCurve,
  RoomMm,
  RoomShape,
  TileSizeMm,
} from "./types";

const MAX_PLAN_TILES = 20_000;
const MAX_GROUT_MM = 25;

function buildRoom(input: PlannerInput): { room: RoomMm } | { error: string } {
  const width = toMm(input.roomWidth, input.unit);
  const height = toMm(input.roomHeight, input.unit);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    return { error: "Enter a room length and width greater than zero." };
  }

  if (input.shape === "curved") {
    const rawSides: CurveSide[] =
      input.curveSides && input.curveSides.length > 0
        ? Array.from(new Set(input.curveSides))
        : ["N"];
    const depth = toMm(input.curveDepth ?? 0, input.unit);
    if (!Number.isFinite(depth) || depth < 1) {
      return { error: "Enter a curve depth greater than zero." };
    }
    const limit = maxCurveDepth(width, height, rawSides);
    if (depth > limit + 0.5) {
      const minHalfSpan = Math.min(
        ...rawSides.map((s) => (s === "N" || s === "S" ? width : height) / 2)
      );
      if (depth > minHalfSpan + 0.5) {
        return { error: "Curve depth cannot exceed half the curved wall's span (semicircle max)." };
      }
      if (
        (rawSides.includes("N") && rawSides.includes("S") && depth > height / 2 + 0.5) ||
        (rawSides.includes("E") && rawSides.includes("W") && depth > width / 2 + 0.5)
      ) {
        return { error: "Curve depth cannot exceed half the room size when opposite walls are curved." };
      }
      return { error: "Curve depth cannot exceed the overall room size." };
    }
    return {
      room: {
        width,
        height,
        notch: null,
        curve: { sides: rawSides, depth: Math.min(depth, limit) },
      },
    };
  }

  if (input.shape !== "l-shape") {
    return { room: { width, height, notch: null, curve: null } };
  }

  const notchWidth = toMm(input.notchWidth, input.unit);
  const notchHeight = toMm(input.notchHeight, input.unit);
  if (
    !Number.isFinite(notchWidth) ||
    !Number.isFinite(notchHeight) ||
    notchWidth < 1 ||
    notchHeight < 1
  ) {
    return { error: "Enter a notch size greater than zero for an L-shaped room." };
  }
  if (notchWidth >= width || notchHeight >= height) {
    return { error: "The notch must be smaller than the overall room on both sides." };
  }

  return {
    room: {
      width,
      height,
      notch: {
        width: notchWidth,
        height: notchHeight,
        corner: input.notchCorner,
      },
      curve: null,
    },
  };
}

export function planRoom(input: PlannerInput): PlanOutput {
  if (
    !Number.isFinite(input.tileWidthMm) ||
    !Number.isFinite(input.tileHeightMm) ||
    input.tileWidthMm < 1 ||
    input.tileHeightMm < 1
  ) {
    return { ok: false, error: "This tile does not have a usable size." };
  }
  if (!Number.isFinite(input.groutMm) || input.groutMm < 0) {
    return { ok: false, error: "Grout cannot be negative." };
  }
  if (input.groutMm > MAX_GROUT_MM) {
    return { ok: false, error: `Grout joint cannot exceed ${MAX_GROUT_MM} mm.` };
  }

  const built = buildRoom(input);
  if ("error" in built) return { ok: false, error: built.error };

  const tileW = input.rotate ? input.tileHeightMm : input.tileWidthMm;
  const tileH = input.rotate ? input.tileWidthMm : input.tileHeightMm;
  const cols = Math.ceil(built.room.width / tileW) + 2;
  const rows = Math.ceil(built.room.height / tileH) + 2;
  if (cols * rows > MAX_PLAN_TILES) {
    return {
      ok: false,
      error: "This room is too large to preview at the selected tile size. Check the units and dimensions.",
    };
  }

  return computeFromMm(
    built.room,
    tileW,
    tileH,
    input.groutMm,
    input.pattern,
    input.offsetXMm,
    input.offsetYMm,
    input.rotate,
    input.breakageBuffer
  );
}

export function roomFromInput(input: PlannerInput): RoomMm | null {
  const built = buildRoom(input);
  if ("error" in built) return null;
  return built.room;
}
