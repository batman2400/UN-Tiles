import { computeFromMm } from "./compute";
import type { Pattern, PlannerResult, RoomMm } from "./types";

const OFFSET_STEPS = 8;
const MAX_OPTIMIZE_TILES = 20_000;

function candidateOffsets(
  pitch: number,
  roomSpan: number,
  notchSpan?: number,
  extraSpans?: number[]
): number[] {
  if (pitch <= 1) return [0];
  const values = new Set<number>([0]);

  const step = Math.max(1, Math.round(pitch / OFFSET_STEPS));
  for (let v = 0; v < pitch; v += step) {
    values.add(v);
  }

  // Analytical optima: flush far wall, centered balance, and notch/curve alignments
  const rem = ((roomSpan % pitch) + pitch) % pitch;
  values.add(Math.round(rem));
  values.add(Math.round(rem / 2));

  if (notchSpan && notchSpan > 0) {
    values.add(Math.round(((notchSpan % pitch) + pitch) % pitch));
    values.add(Math.round((((roomSpan - notchSpan) % pitch) + pitch) % pitch));
  }

  if (extraSpans) {
    for (const s of extraSpans) {
      if (Number.isFinite(s)) {
        values.add(Math.round(((s % pitch) + pitch) % pitch));
      }
    }
  }

  return Array.from(values).filter((v) => v >= 0 && v < pitch);
}

export type MinimizeWasteParams = {
  room: RoomMm;
  tileWidthMm: number;
  tileHeightMm: number;
  groutMm: number;
  pattern: Pattern;
  allowRotate: boolean;
  breakageBuffer: number;
};

/**
 * Search start offsets (and rotation for non-square tiles) for the fewest physical tiles.
 */
export function minimizeWaste(params: MinimizeWasteParams): PlannerResult {
  const square = params.tileWidthMm === params.tileHeightMm;
  const rotations = params.allowRotate && !square ? [false, true] : [false];
  const grout = Number.isFinite(params.groutMm) ? Math.max(0, params.groutMm) : 0;

  let best: PlannerResult | null = null;

  for (const rotate of rotations) {
    const tileW = rotate ? params.tileHeightMm : params.tileWidthMm;
    const tileH = rotate ? params.tileWidthMm : params.tileHeightMm;
    const cols = Math.ceil(params.room.width / tileW) + 2;
    const rows = Math.ceil(params.room.height / tileH) + 2;
    if (cols * rows > MAX_OPTIMIZE_TILES) continue;

    const pitchX = tileW + grout;
    const pitchY = tileH + grout;
    const depths = params.room.curve?.depths;
    const extraX = depths
      ? [
          ...(depths.N !== undefined || depths.S !== undefined
            ? [params.room.width / 2, (params.room.width - tileW) / 2]
            : []),
          ...(depths.W !== undefined ? [depths.W] : []),
          ...(depths.E !== undefined ? [params.room.width - depths.E] : []),
        ]
      : undefined;
    const extraY = depths
      ? [
          ...(depths.W !== undefined || depths.E !== undefined
            ? [params.room.height / 2, (params.room.height - tileH) / 2]
            : []),
          ...(depths.N !== undefined ? [depths.N] : []),
          ...(depths.S !== undefined ? [params.room.height - depths.S] : []),
        ]
      : undefined;
    const xs = candidateOffsets(pitchX, params.room.width, params.room.notch?.width, extraX);
    const ys = candidateOffsets(pitchY, params.room.height, params.room.notch?.height, extraY);

    for (const ox of xs) {
      for (const oy of ys) {
        const result = computeFromMm(
          params.room,
          tileW,
          tileH,
          grout,
          params.pattern,
          ox,
          oy,
          rotate,
          params.breakageBuffer
        );
        if (
          !best ||
          result.physicalTiles < best.physicalTiles ||
          (result.physicalTiles === best.physicalTiles && result.wastePct < best.wastePct) ||
          (result.physicalTiles === best.physicalTiles &&
            result.wastePct === best.wastePct &&
            result.cutCount < best.cutCount)
        ) {
          best = result;
        }
      }
    }
  }

  if (!best) {
    return computeFromMm(
      params.room,
      params.tileWidthMm,
      params.tileHeightMm,
      grout,
      params.pattern,
      0,
      0,
      false,
      params.breakageBuffer
    );
  }

  return best;
}
