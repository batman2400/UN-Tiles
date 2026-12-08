import type { PlacedTile, Rect } from "./types";

const SAW_KERF_MM = 2;

interface Shelf {
  y: number;
  height: number;
  usedWidth: number;
}

interface TileBin {
  shelves: Shelf[];
  ids: number[];
}

function tryPlaceInBin(bin: TileBin, rect: Rect, tileW: number, tileH: number): boolean {
  const orientations: [number, number][] =
    rect.w === rect.h
      ? [[rect.w, rect.h]]
      : [
          [rect.w, rect.h],
          [rect.h, rect.w],
        ];

  for (const [rw, rh] of orientations) {
    if (rw > tileW || rh > tileH) continue;

    // 1. Try existing shelves in this bin
    for (const shelf of bin.shelves) {
      if (rh <= shelf.height) {
        const xNeeded = shelf.usedWidth > 0 ? shelf.usedWidth + SAW_KERF_MM + rw : rw;
        if (xNeeded <= tileW) {
          shelf.usedWidth = xNeeded;
          return true;
        }
      }
    }

    // 2. Try opening a new shelf below existing shelves
    const lastShelf = bin.shelves[bin.shelves.length - 1];
    const nextY = lastShelf ? lastShelf.y + lastShelf.height + SAW_KERF_MM : 0;
    if (nextY + rh <= tileH) {
      bin.shelves.push({ y: nextY, height: rh, usedWidth: rw });
      return true;
    }
  }

  return false;
}

/**
 * Pack rectangular cut leftovers onto shared physical tiles using 2D shelf packing
 * with a 2 mm saw-blade kerf allowance between pieces sharing a tile.
 * L-shaped used parts cannot pack with others and each costs one tile.
 */
export function packCuts(
  tiles: PlacedTile[],
  tileW: number,
  tileH: number
): { packedCutTiles: number; pairedCutIds: number[][] } {
  const cuts = tiles.filter((t) => t.kind === "cut");
  const pairable = cuts
    .filter((t) => t.used && t.used.w > 0 && t.used.h > 0)
    .sort((a, b) => {
      const aMax = Math.max(a.used!.w, a.used!.h);
      const bMax = Math.max(b.used!.w, b.used!.h);
      if (bMax !== aMax) return bMax - aMax;
      return b.usedArea - a.usedArea;
    });
  const unpairedL = cuts.length - pairable.length;

  const bins: TileBin[] = [];

  for (const cut of pairable) {
    if (!cut.used) continue;
    let placed = false;
    for (const bin of bins) {
      if (tryPlaceInBin(bin, cut.used, tileW, tileH)) {
        bin.ids.push(cut.id);
        placed = true;
        break;
      }
    }
    if (!placed) {
      const freshBin: TileBin = { shelves: [], ids: [cut.id] };
      tryPlaceInBin(freshBin, cut.used, tileW, tileH);
      bins.push(freshBin);
    }
  }

  const pairedCutIds = bins.filter((b) => b.ids.length >= 2).map((b) => b.ids);
  const packedCutTiles = unpairedL + bins.length;
  return { packedCutTiles, pairedCutIds };
}
