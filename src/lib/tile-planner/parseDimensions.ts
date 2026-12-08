import type { TileSizeMm } from "./types";

const SIZE_RE = /(\d+(?:\.\d+)?)\s*[x×X]\s*(\d+(?:\.\d+)?)/;
const LEADING_NEG_DIM_RE = /(?:^|[^\w.])-\s*\d+(?:\.\d+)?\s*[x×X]/;
const NEGATIVE_SECOND_DIM_RE = /[x×X]\s*-\s*\d/;

/**
 * Parse catalog dimension strings such as "60x60 cm", "600x600mm", "12x24 inches",
 * "1.2x0.6m", or "2x2 ft" into millimetres. Defaults to centimetres when
 * no unit is present (catalog convention).
 */
export function parseDimensions(raw: string): TileSizeMm | null {
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (!text) return null;
  if (LEADING_NEG_DIM_RE.test(text) || NEGATIVE_SECOND_DIM_RE.test(text)) return null;

  const match = text.match(SIZE_RE);
  if (!match) return null;

  const a = Number(match[1]);
  const b = Number(match[2]);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) {
    return null;
  }

  // Prefer unit text immediately following the dimensions when present, falling back to full string
  const afterStart = (match.index ?? 0) + match[0].length;
  const after = text.slice(afterStart);
  const unitSource = after.trim().length > 0 ? after : text;
  const lower = unitSource.toLowerCase();

  let factor = 10; // cm -> mm (default catalog convention)
  if (/(?:^|[\s\d])mm\b/.test(lower)) {
    factor = 1;
  } else if (/(?:^|[\s\d])cm\b/.test(lower)) {
    factor = 10;
  } else if (/(?:^|[\s\d])(?:ft|feet|foot)\b|['′]/.test(lower)) {
    factor = 304.8;
  } else if (/(?:^|[\s\d])(?:in|inch|inches)\b|["″]/.test(lower)) {
    factor = 25.4;
  } else if (/(?:^|[\s\d])m\b/.test(lower)) {
    factor = 1000;
  }

  const widthMm = Math.round(a * factor);
  const heightMm = Math.round(b * factor);
  if (widthMm < 1 || heightMm < 1) return null;

  return { widthMm, heightMm };
}

export function productHasParsableSize(dimensions: string): boolean {
  return parseDimensions(dimensions) !== null;
}
