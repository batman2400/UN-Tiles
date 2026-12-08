import type { CurveDepths, CurveSide, Point, Rect, RoomMm } from "./types";

const CURVE_ARC_SEGMENTS = 64;
const EPSILON = 1e-6;
const AREA_EPSILON = 1e-3;

interface CurveArcParams {
  side: CurveSide;
  depth: number;
  span: number;
  radius: number;
  cx: number;
  cy: number;
  arcBandRect: Rect;
}

export function maxSideCurveDepth(
  width: number,
  height: number,
  side: CurveSide,
  depths: CurveDepths
): number {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return 0;
  }

  const span = side === "N" || side === "S" ? width : height;
  const depthLimit = side === "N" || side === "S" ? height : width;
  const opposite: CurveSide = side === "N" ? "S" : side === "S" ? "N" : side === "E" ? "W" : "E";
  const oppVal = depths[opposite];
  const oppDepth = oppVal !== undefined && Number.isFinite(oppVal) && oppVal > 0 ? oppVal : 0;

  return Math.max(0, Math.min(span / 2, depthLimit - oppDepth));
}

function curveArcsParams(room: RoomMm): CurveArcParams[] {
  if (!room.curve) return [];
  const W = room.width;
  const H = room.height;
  if (!Number.isFinite(W) || !Number.isFinite(H) || W <= 0 || H <= 0) return [];

  const canonical: CurveSide[] = ["N", "E", "S", "W"];
  const clamped: Partial<Record<CurveSide, number>> = {};

  for (const side of canonical) {
    const val = room.curve.depths[side];
    if (val === undefined || !Number.isFinite(val) || val <= 0) continue;
    const span = side === "N" || side === "S" ? W : H;
    const depthLimit = side === "N" || side === "S" ? H : W;
    const d = Math.min(val, span / 2, depthLimit);
    if (d > 0) clamped[side] = d;
  }

  if (clamped.N !== undefined && clamped.S !== undefined && clamped.N + clamped.S > H) {
    clamped.S = Math.max(0, H - clamped.N);
    if (clamped.S <= 0) delete clamped.S;
  }
  if (clamped.W !== undefined && clamped.E !== undefined && clamped.W + clamped.E > W) {
    clamped.E = Math.max(0, W - clamped.W);
    if (clamped.E <= 0) delete clamped.E;
  }

  const out: CurveArcParams[] = [];
  for (const side of canonical) {
    const d = clamped[side];
    if (d === undefined || d <= 0) continue;
    const span = side === "N" || side === "S" ? W : H;
    const radius = (d * d + (span / 2) ** 2) / (2 * d);

    switch (side) {
      case "N":
        out.push({ side, depth: d, span, radius, cx: W / 2, cy: radius, arcBandRect: { x: 0, y: 0, w: W, h: d } });
        break;
      case "S":
        out.push({ side, depth: d, span, radius, cx: W / 2, cy: H - radius, arcBandRect: { x: 0, y: H - d, w: W, h: d } });
        break;
      case "W":
        out.push({ side, depth: d, span, radius, cx: radius, cy: H / 2, arcBandRect: { x: 0, y: 0, w: d, h: H } });
        break;
      case "E":
        out.push({ side, depth: d, span, radius, cx: W - radius, cy: H / 2, arcBandRect: { x: W - d, y: 0, w: d, h: H } });
        break;
    }
  }

  return out;
}

function hasNonOverlappingCurves(arcs: CurveArcParams[]): boolean {
  if (arcs.length <= 1) return true;
  if (arcs.length > 2) return false;
  const [a, b] = arcs;
  return (
    (a.side === "N" && b.side === "S") ||
    (a.side === "S" && b.side === "N") ||
    (a.side === "E" && b.side === "W") ||
    (a.side === "W" && b.side === "E")
  );
}

function clipHalfPlane(
  poly: Point[],
  isInside: (p: Point) => boolean,
  intersect: (a: Point, b: Point) => Point
): Point[] {
  if (poly.length === 0) return [];
  const out: Point[] = [];
  let prev = poly[poly.length - 1];
  let prevIn = isInside(prev);

  for (const curr of poly) {
    const currIn = isInside(curr);
    if (currIn) {
      if (!prevIn) out.push(intersect(prev, curr));
      out.push(curr);
    } else if (prevIn) {
      out.push(intersect(prev, curr));
    }
    prev = curr;
    prevIn = currIn;
  }

  return out;
}

function clipConvexPolygon(subject: Point[], clip: Point[]): Point[] {
  let output = subject;
  for (let i = 0; i < clip.length; i++) {
    if (output.length < 3) return [];
    const a = clip[i];
    const b = clip[(i + 1) % clip.length];
    const abx = a.x - b.x;
    const aby = a.y - b.y;
    // Clockwise polygon in screen coordinates (+x right, +y down): interior is >= 0
    const isInside = (p: Point) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) >= -1e-7;
    const intersect = (p1: Point, p2: Point): Point => {
      const denom = (p1.x - p2.x) * aby - (p1.y - p2.y) * abx;
      if (Math.abs(denom) < 1e-12) return p1;
      const t = ((p1.x - a.x) * aby - (p1.y - a.y) * abx) / denom;
      return { x: p1.x + t * (p2.x - p1.x), y: p1.y + t * (p2.y - p1.y) };
    };
    output = clipHalfPlane(output, isInside, intersect);
  }
  return output;
}

function clipPolygonToRect(poly: Point[], rect: Rect): Point[] {
  const xMin = rect.x;
  const xMax = rect.x + rect.w;
  const yMin = rect.y;
  const yMax = rect.y + rect.h;

  let out = clipHalfPlane(
    poly,
    (p) => p.x >= xMin,
    (a, b) => {
      const dx = b.x - a.x;
      const t = Math.abs(dx) < 1e-12 ? 0 : (xMin - a.x) / dx;
      return { x: xMin, y: a.y + t * (b.y - a.y) };
    }
  );
  out = clipHalfPlane(
    out,
    (p) => p.x <= xMax,
    (a, b) => {
      const dx = b.x - a.x;
      const t = Math.abs(dx) < 1e-12 ? 0 : (xMax - a.x) / dx;
      return { x: xMax, y: a.y + t * (b.y - a.y) };
    }
  );
  out = clipHalfPlane(
    out,
    (p) => p.y >= yMin,
    (a, b) => {
      const dy = b.y - a.y;
      const t = Math.abs(dy) < 1e-12 ? 0 : (yMin - a.y) / dy;
      return { x: a.x + t * (b.x - a.x), y: yMin };
    }
  );
  out = clipHalfPlane(
    out,
    (p) => p.y <= yMax,
    (a, b) => {
      const dy = b.y - a.y;
      const t = Math.abs(dy) < 1e-12 ? 0 : (yMax - a.y) / dy;
      return { x: a.x + t * (b.x - a.x), y: yMax };
    }
  );
  return out;
}

function polygonArea(pts: Point[]): number {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) * 0.5;
}

const curvedPolyCache = new WeakMap<RoomMm, Point[]>();

function singleSideCurvePolygon(W: number, H: number, arc: CurveArcParams): Point[] {
  const halfAngle = Math.asin(Math.min(1, arc.span / 2 / arc.radius));
  const peakAngle =
    arc.side === "N"
      ? -Math.PI / 2
      : arc.side === "E"
        ? 0
        : arc.side === "S"
          ? Math.PI / 2
          : Math.PI;
  const startAngle = peakAngle - halfAngle;
  const endAngle = peakAngle + halfAngle;

  let startPt: Point;
  let endPt: Point;
  let tailPts: Point[];

  switch (arc.side) {
    case "N":
      startPt = { x: 0, y: arc.depth };
      endPt = { x: W, y: arc.depth };
      tailPts = H > arc.depth ? [{ x: W, y: H }, { x: 0, y: H }] : [];
      break;
    case "E":
      startPt = { x: W - arc.depth, y: 0 };
      endPt = { x: W - arc.depth, y: H };
      tailPts = W > arc.depth ? [{ x: 0, y: H }, { x: 0, y: 0 }] : [];
      break;
    case "S":
      startPt = { x: W, y: H - arc.depth };
      endPt = { x: 0, y: H - arc.depth };
      tailPts = H > arc.depth ? [{ x: 0, y: 0 }, { x: W, y: 0 }] : [];
      break;
    case "W":
      startPt = { x: arc.depth, y: H };
      endPt = { x: arc.depth, y: 0 };
      tailPts = W > arc.depth ? [{ x: W, y: 0 }, { x: W, y: H }] : [];
      break;
  }

  const pts: Point[] = [startPt];
  for (let i = 1; i < CURVE_ARC_SEGMENTS; i++) {
    const t = i / CURVE_ARC_SEGMENTS;
    const angle = startAngle + (endAngle - startAngle) * t;
    pts.push({
      x: arc.cx + arc.radius * Math.cos(angle),
      y: arc.cy + arc.radius * Math.sin(angle),
    });
  }
  pts.push(endPt, ...tailPts);
  return pts;
}

function isPointInCurvedRoom(x: number, y: number, arc: CurveArcParams, room: RoomMm): boolean {
  if (x < -EPSILON || x > room.width + EPSILON || y < -EPSILON || y > room.height + EPSILON) {
    return false;
  }
  switch (arc.side) {
    case "N":
      if (y >= arc.depth - EPSILON) return true;
      break;
    case "S":
      if (y <= room.height - arc.depth + EPSILON) return true;
      break;
    case "W":
      if (x >= arc.depth - EPSILON) return true;
      break;
    case "E":
      if (x <= room.width - arc.depth + EPSILON) return true;
      break;
  }
  const dx = x - arc.cx;
  const dy = y - arc.cy;
  return dx * dx + dy * dy <= arc.radius * arc.radius + EPSILON;
}

function circleIntegral(u: number, r: number): number {
  const clamped = Math.max(-r, Math.min(r, u));
  return 0.5 * (clamped * Math.sqrt(Math.max(0, r * r - clamped * clamped)) + r * r * Math.asin(clamped / r));
}

function arcBandIntersectionArea(rect: Rect, arc: CurveArcParams): number {
  const { side, cx, cy, radius: r } = arc;
  let u0: number;
  let u1: number;
  let dyNear: number;
  let dyFar: number;

  switch (side) {
    case "N":
      u0 = rect.x - cx;
      u1 = rect.x + rect.w - cx;
      dyNear = cy - (rect.y + rect.h);
      dyFar = cy - rect.y;
      break;
    case "S":
      u0 = rect.x - cx;
      u1 = rect.x + rect.w - cx;
      dyNear = rect.y - cy;
      dyFar = rect.y + rect.h - cy;
      break;
    case "W":
      u0 = rect.y - cy;
      u1 = rect.y + rect.h - cy;
      dyNear = cx - (rect.x + rect.w);
      dyFar = cx - rect.x;
      break;
    case "E":
      u0 = rect.y - cy;
      u1 = rect.y + rect.h - cy;
      dyNear = rect.x - cx;
      dyFar = rect.x + rect.w - cx;
      break;
  }

  dyNear = Math.max(0, dyNear);
  dyFar = Math.min(r, dyFar);
  if (dyFar <= dyNear || u1 <= u0) return 0;

  const uMax = Math.sqrt(Math.max(0, r * r - dyNear * dyNear));
  const uFull = Math.sqrt(Math.max(0, r * r - dyFar * dyFar));

  let area = 0;

  // Full-height middle interval [-uFull, uFull]
  const midLo = Math.max(u0, -uFull);
  const midHi = Math.min(u1, uFull);
  if (midHi > midLo) {
    area += (midHi - midLo) * (dyFar - dyNear);
  }

  // Left curved interval [-uMax, -uFull]
  const leftLo = Math.max(u0, -uMax);
  const leftHi = Math.min(u1, -uFull);
  if (leftHi > leftLo) {
    area += circleIntegral(leftHi, r) - circleIntegral(leftLo, r) - dyNear * (leftHi - leftLo);
  }

  // Right curved interval [uFull, uMax]
  const rightLo = Math.max(u0, uFull);
  const rightHi = Math.min(u1, uMax);
  if (rightHi > rightLo) {
    area += circleIntegral(rightHi, r) - circleIntegral(rightLo, r) - dyNear * (rightHi - rightLo);
  }

  return Math.max(0, area);
}

export function rectArea(r: Rect): number {
  return r.w * r.h;
}

export function intersectRects(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.w, b.x + b.w);
  const bottom = Math.min(a.y + a.h, b.y + b.h);
  if (right <= x || bottom <= y) return null;
  return { x, y, w: right - x, h: bottom - y };
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return intersectRects(a, b) !== null;
}

export function boundingRect(room: RoomMm): Rect {
  return { x: 0, y: 0, w: room.width, h: room.height };
}

export function notchRect(room: RoomMm): Rect | null {
  if (!room.notch) return null;
  const { width, height, corner } = room.notch;
  switch (corner) {
    case "NW":
      return { x: 0, y: 0, w: width, h: height };
    case "NE":
      return { x: room.width - width, y: 0, w: width, h: height };
    case "SW":
      return { x: 0, y: room.height - height, w: width, h: height };
    case "SE":
      return { x: room.width - width, y: room.height - height, w: width, h: height };
  }
}

export function roomAreaMm2(room: RoomMm): number {
  const arcs = curveArcsParams(room);
  if (arcs.length > 0) {
    if (hasNonOverlappingCurves(arcs)) {
      let area = room.width * room.height;
      for (const arc of arcs) {
        const halfAngle = Math.asin(Math.min(1, arc.span / 2 / arc.radius));
        const segmentArea = arc.radius * arc.radius * halfAngle - (arc.span / 2) * (arc.radius - arc.depth);
        const cutoutArea = arc.span * arc.depth - segmentArea;
        area -= cutoutArea;
      }
      return Math.max(0, area);
    }
    return polygonArea(roomPolygon(room));
  }

  const full = room.width * room.height;
  if (!room.notch) return full;
  return full - room.notch.width * room.notch.height;
}

export function isTileFullyInRoom(tile: Rect, room: RoomMm): boolean {
  const bounds = boundingRect(room);
  if (tile.x < bounds.x || tile.y < bounds.y) return false;
  if (tile.x + tile.w > bounds.x + bounds.w) return false;
  if (tile.y + tile.h > bounds.y + bounds.h) return false;
  const notch = notchRect(room);
  if (notch && rectsOverlap(tile, notch)) return false;

  const arcs = curveArcsParams(room);
  if (arcs.length > 0) {
    const corners: [number, number][] = [
      [tile.x, tile.y],
      [tile.x + tile.w, tile.y],
      [tile.x, tile.y + tile.h],
      [tile.x + tile.w, tile.y + tile.h],
    ];
    return arcs.every((arc) =>
      corners.every(([px, py]) => isPointInCurvedRoom(px, py, arc, room))
    );
  }

  return true;
}

/**
 * Subtract `hole` from `outer` when the hole is contained in outer.
 * Returns a rectangle if the remainder is rectangular, otherwise null (L-shape).
 */
export function subtractRect(outer: Rect, hole: Rect): Rect | null {
  const cut = intersectRects(outer, hole);
  if (!cut) return outer;
  if (cut.w === outer.w && cut.h === outer.h) return null;
  if (cut.w <= 0 || cut.h <= 0) return outer;

  if (cut.w === outer.w) {
    if (cut.y === outer.y) {
      const h = outer.h - cut.h;
      if (h <= 0) return null;
      return { x: outer.x, y: cut.y + cut.h, w: outer.w, h };
    }
    if (cut.y + cut.h === outer.y + outer.h) {
      const h = outer.h - cut.h;
      if (h <= 0) return null;
      return { x: outer.x, y: outer.y, w: outer.w, h };
    }
  }

  if (cut.h === outer.h) {
    if (cut.x === outer.x) {
      const w = outer.w - cut.w;
      if (w <= 0) return null;
      return { x: cut.x + cut.w, y: outer.y, w, h: outer.h };
    }
    if (cut.x + cut.w === outer.x + outer.w) {
      const w = outer.w - cut.w;
      if (w <= 0) return null;
      return { x: outer.x, y: outer.y, w, h: outer.h };
    }
  }

  return null;
}

export function clipTileToRoom(
  tile: Rect,
  room: RoomMm
): { used: Rect | null; usedArea: number } | null {
  const clipped = intersectRects(tile, boundingRect(room));
  if (!clipped) return null;

  const arcs = curveArcsParams(room);
  if (arcs.length > 0) {
    const corners: [number, number][] = [
      [clipped.x, clipped.y],
      [clipped.x + clipped.w, clipped.y],
      [clipped.x, clipped.y + clipped.h],
      [clipped.x + clipped.w, clipped.y + clipped.h],
    ];

    // Fast path 1: all 4 corners inside every curve -> pure rect (full or straight-wall cut)
    if (arcs.every((arc) => corners.every(([px, py]) => isPointInCurvedRoom(px, py, arc, room)))) {
      return { used: clipped, usedArea: rectArea(clipped) };
    }

    // Fast path 2: completely outside any curve's circle inside its arc band
    for (const arc of arcs) {
      const b = arc.arcBandRect;
      const insideBand =
        clipped.x >= b.x - EPSILON &&
        clipped.x + clipped.w <= b.x + b.w + EPSILON &&
        clipped.y >= b.y - EPSILON &&
        clipped.y + clipped.h <= b.y + b.h + EPSILON;
      if (insideBand) {
        const nearX = Math.max(clipped.x, Math.min(arc.cx, clipped.x + clipped.w));
        const nearY = Math.max(clipped.y, Math.min(arc.cy, clipped.y + clipped.h));
        if ((nearX - arc.cx) ** 2 + (nearY - arc.cy) ** 2 >= arc.radius * arc.radius) {
          return null;
        }
      }
    }

    let usedArea: number;
    if (hasNonOverlappingCurves(arcs)) {
      let area = rectArea(clipped);
      for (const arc of arcs) {
        const inArc = intersectRects(clipped, arc.arcBandRect);
        if (inArc) {
          area -= rectArea(inArc) - arcBandIntersectionArea(inArc, arc);
        }
      }
      usedArea = Math.max(0, area);
    } else {
      usedArea = polygonArea(clipPolygonToRect(roomPolygon(room), clipped));
    }

    if (usedArea <= AREA_EPSILON) return null;

    const touchesCurve = usedArea < rectArea(clipped) - AREA_EPSILON;
    return { used: touchesCurve ? null : clipped, usedArea };
  }

  const notch = notchRect(room);
  if (!notch) {
    return { used: clipped, usedArea: rectArea(clipped) };
  }

  const hole = intersectRects(clipped, notch);
  if (!hole) {
    return { used: clipped, usedArea: rectArea(clipped) };
  }

  const usedArea = rectArea(clipped) - rectArea(hole);
  if (usedArea <= 0) return null;

  return { used: subtractRect(clipped, hole), usedArea };
}

export function roomPolygon(room: RoomMm): Point[] {
  const W = room.width;
  const H = room.height;

  const arcs = curveArcsParams(room);
  if (arcs.length > 0) {
    const cached = curvedPolyCache.get(room);
    if (cached) return cached;

    let poly = singleSideCurvePolygon(W, H, arcs[0]);
    for (let i = 1; i < arcs.length; i++) {
      poly = clipConvexPolygon(poly, singleSideCurvePolygon(W, H, arcs[i]));
    }
    curvedPolyCache.set(room, poly);
    return poly;
  }

  if (!room.notch) {
    return [
      { x: 0, y: 0 },
      { x: W, y: 0 },
      { x: W, y: H },
      { x: 0, y: H },
    ];
  }

  const nW = room.notch.width;
  const nH = room.notch.height;
  switch (room.notch.corner) {
    case "NW":
      return [
        { x: nW, y: 0 },
        { x: W, y: 0 },
        { x: W, y: H },
        { x: 0, y: H },
        { x: 0, y: nH },
        { x: nW, y: nH },
      ];
    case "NE":
      return [
        { x: 0, y: 0 },
        { x: W - nW, y: 0 },
        { x: W - nW, y: nH },
        { x: W, y: nH },
        { x: W, y: H },
        { x: 0, y: H },
      ];
    case "SW":
      return [
        { x: 0, y: 0 },
        { x: W, y: 0 },
        { x: W, y: H },
        { x: nW, y: H },
        { x: nW, y: H - nH },
        { x: 0, y: H - nH },
      ];
    case "SE":
      return [
        { x: 0, y: 0 },
        { x: W, y: 0 },
        { x: W, y: H - nH },
        { x: W - nW, y: H - nH },
        { x: W - nW, y: H },
        { x: 0, y: H },
      ];
  }
}

export function polygonToPath(points: Point[]): string {
  if (points.length === 0) return "";
  const [first, ...rest] = points;
  return `M ${first.x} ${first.y} ${rest.map((p) => `L ${p.x} ${p.y}`).join(" ")} Z`;
}
