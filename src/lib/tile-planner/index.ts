import { computeFromMm } from "./compute";
import { toMm } from "./units";
import type { CurveDepths, CurveSide, PlanOutput, PlannerInput, RoomMm } from "./types";

export { MAX_BREAKAGE_BUFFER } from "./compute";
export { parseDimensions, productHasParsableSize } from "./parseDimensions";
export { minimizeWaste } from "./optimize";
export { findBestFitTiles } from "./bestFit";
export { mm2ToSqft, tileAreaSqft, toMm } from "./units";
export { maxSideCurveDepth, polygonToPath, roomPolygon } from "./geometry";
export type { BestFitCandidate } from "./bestFit";
export type {
  CurveDepths,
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
    const sideNames: Record<CurveSide, string> = {
      N: "Top",
      S: "Bottom",
      W: "Left",
      E: "Right",
    };
    const rawDepths = input.curveDepths ?? {};
    const activeSides = (["N", "S", "W", "E"] as CurveSide[]).filter(
      (s) => rawDepths[s] !== undefined
    );
    if (activeSides.length === 0) {
      return { error: "Select at least one curved wall." };
    }

    const depthsMm: CurveDepths = {};
    for (const side of activeSides) {
      const d = toMm(rawDepths[side] ?? 0, input.unit);
      if (!Number.isFinite(d) || d < 1) {
        return { error: `Enter a curve depth greater than zero for the ${sideNames[side]} wall.` };
      }
      const span = side === "N" || side === "S" ? width : height;
      const depthLimit = side === "N" || side === "S" ? height : width;
      if (d > span / 2 + 0.5) {
        return {
          error: `${sideNames[side]} curve depth cannot exceed half its wall span (semicircle max).`,
        };
      }
      if (d > depthLimit + 0.5) {
        return {
          error: `${sideNames[side]} curve depth cannot exceed the overall room size.`,
        };
      }
      depthsMm[side] = Math.min(d, span / 2, depthLimit);
    }

    if (depthsMm.N !== undefined && depthsMm.S !== undefined) {
      if (depthsMm.N + depthsMm.S > height + 0.5) {
        return { error: "Top + Bottom curve depths cannot exceed the overall room length." };
      }
      if (depthsMm.N + depthsMm.S > height) {
        depthsMm.S = Math.max(0, height - depthsMm.N);
      }
    }
    if (depthsMm.W !== undefined && depthsMm.E !== undefined) {
      if (depthsMm.W + depthsMm.E > width + 0.5) {
        return { error: "Left + Right curve depths cannot exceed the overall room width." };
      }
      if (depthsMm.W + depthsMm.E > width) {
        depthsMm.E = Math.max(0, width - depthsMm.W);
      }
    }

    return {
      room: {
        width,
        height,
        notch: null,
        curve: { depths: depthsMm },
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
