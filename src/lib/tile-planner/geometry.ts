import type { CurveSide, Point, Rect, RoomMm } from "./types";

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
  straightRect: Rect | null;
  arcBandRect: Rect;
}

function curveArcParams(room: RoomMm): CurveArcParams | null {
  if (!room.curve || room.curve.depth <= 0) return null;
  const { side } = room.curve;
  const W = room.width;
  const H = room.height;
  const span = side === "N" || side === "S" ? W : H;
  const depthLimit = side === "N" || side === "S" ? H : W;
  const d = Math.min(room.curve.depth, span / 2, depthLimit);
  if (d <= 0 || span <= 0) return null;

  const radius = (d * d + (span / 2) ** 2) / (2 * d);

  switch (side) {
    case "N":
      return {
        side,
        depth: d,
        span,
        radius,
        cx: W / 2,
        cy: radius,
        straightRect: H > d ? { x: 0, y: d, w: W, h: H - d } : null,
        arcBandRect: { x: 0, y: 0, w: W, h: d },
      };
    case "S":
      return {
        side,
        depth: d,
        span,
        radius,
        cx: W / 2,
        cy: H - radius,
        straightRect: H > d ? { x: 0, y: 0, w: W, h: H - d } : null,
        arcBandRect: { x: 0, y: H - d, w: W, h: d },
      };
    case "W":
      return {
        side,
        depth: d,
        span,
        radius,
        cx: radius,
        cy: H / 2,
        straightRect: W > d ? { x: d, y: 0, w: W - d, h: H } : null,
        arcBandRect: { x: 0, y: 0, w: d, h: H },
      };
    case "E":
      return {
        side,
        depth: d,
        span,
        radius,
        cx: W - radius,
        cy: H / 2,
        straightRect: W > d ? { x: 0, y: 0, w: W - d, h: H } : null,
        arcBandRect: { x: W - d, y: 0, w: d, h: H },
      };
  }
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
  const arc = curveArcParams(room);
  if (arc) {
    const straightArea = arc.straightRect ? rectArea(arc.straightRect) : 0;
    const halfAngle = Math.asin(Math.min(1, arc.span / 2 / arc.radius));
    const segmentArea = arc.radius * arc.radius * halfAngle - (arc.span / 2) * (arc.radius - arc.depth);
    return straightArea + segmentArea;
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

  const arc = curveArcParams(room);
  if (arc) {
    return (
      isPointInCurvedRoom(tile.x, tile.y, arc, room) &&
      isPointInCurvedRoom(tile.x + tile.w, tile.y, arc, room) &&
      isPointInCurvedRoom(tile.x, tile.y + tile.h, arc, room) &&
      isPointInCurvedRoom(tile.x + tile.w, tile.y + tile.h, arc, room)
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

  const arc = curveArcParams(room);
  if (arc) {
    const inStraight = arc.straightRect ? intersectRects(clipped, arc.straightRect) : null;
    const inArc = intersectRects(clipped, arc.arcBandRect);
    if (!inArc) {
      return { used: clipped, usedArea: rectArea(clipped) };
    }

    const r2 = arc.radius * arc.radius;
    const fx = Math.abs(inArc.x - arc.cx) > Math.abs(inArc.x + inArc.w - arc.cx) ? inArc.x : inArc.x + inArc.w;
    const fy = Math.abs(inArc.y - arc.cy) > Math.abs(inArc.y + inArc.h - arc.cy) ? inArc.y : inArc.y + inArc.h;
    const maxDist2 = (fx - arc.cx) ** 2 + (fy - arc.cy) ** 2;

    const nearX = Math.max(inArc.x, Math.min(arc.cx, inArc.x + inArc.w));
    const nearY = Math.max(inArc.y, Math.min(arc.cy, inArc.y + inArc.h));
    const minDist2 = (nearX - arc.cx) ** 2 + (nearY - arc.cy) ** 2;

    let arcArea: number;
    if (maxDist2 <= r2 + EPSILON) {
      arcArea = rectArea(inArc);
    } else if (minDist2 >= r2) {
      arcArea = 0;
    } else {
      arcArea = arcBandIntersectionArea(inArc, arc);
    }

    const usedArea = (inStraight ? rectArea(inStraight) : 0) + arcArea;
    if (usedArea <= AREA_EPSILON) return null;

    const touchesCurve = arcArea < rectArea(inArc) - AREA_EPSILON;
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

  const arc = curveArcParams(room);
  if (arc) {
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
