"use client";

import { useId, useState } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import { polygonToPath, type LengthUnit, type PlannerResult } from "@/lib/tile-planner";

const MAX_SVG_TILES = 4000;

export function LayoutCanvas({
  result,
  widthLabel,
  heightLabel,
  unit = "ft",
}: {
  result: PlannerResult | null;
  widthLabel?: string;
  heightLabel?: string;
  unit?: LengthUnit;
}) {
  const uid = useId().replace(/:/g, "");
  const [zoom, setZoom] = useState<1 | 1.5 | 2>(1);

  if (!result) {
    return (
      <div className="flex items-center justify-center aspect-[4/3] rounded-2xl border border-dashed border-gray-200 bg-gray-50 text-sm text-gray-500 px-4 text-center">
        Enter a room and choose a tile to preview the layout.
      </div>
    );
  }

  const { room, roomPolygon: poly, tiles, pairedCutIds } = result;
  const maxDim = Math.max(room.width, room.height);
  const pad = maxDim * 0.04;
  const labelSize = Math.max(maxDim * 0.032, 14);
  const topExtra = widthLabel ? labelSize * 1.9 : 0;
  const leftExtra = heightLabel ? labelSize * 1.9 : 0;
  const vbW = room.width + pad * 2 + leftExtra;
  const vbH = room.height + pad * 2 + topExtra;
  const clipId = `room-clip-${uid}`;
  const hatchId = `cut-hatch-${uid}`;
  const pairSet = new Set(pairedCutIds.flat());
  const path = polygonToPath(poly);

  const hatchSize = Math.max(8, maxDim / 80);
  const isDense = tiles.length > MAX_SVG_TILES;
  const formatUnit = (mm: number) => {
    const val = unit === "ft" ? mm / 304.8 : mm / 1000;
    return `${Math.round(val * 100) / 100} ${unit}`;
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
      {/* Blueprint toolbar */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-gray-100 bg-gray-50/70">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
          2D Layout Blueprint
        </span>
        <div className="inline-flex items-center gap-1 rounded-lg bg-white border border-gray-200 p-0.5">
          {([1, 1.5, 2] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setZoom(level)}
              aria-pressed={zoom === level}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                zoom === level
                  ? "bg-zinc-900 text-white"
                  : "text-gray-600 hover:text-zinc-900"
              }`}
            >
              {level === 1 ? (
                <ZoomOut className="w-3 h-3" />
              ) : (
                <ZoomIn className="w-3 h-3" />
              )}
              <span>{level}x</span>
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-auto bg-[#f7f5f2] max-h-[min(62vh,540px)]">
        <svg
          viewBox={`${-(pad + leftExtra)} ${-(pad + topExtra)} ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          style={
            zoom === 1
              ? {
                  width: "100%",
                  height: "auto",
                  maxHeight: "min(62vh, 540px)",
                  aspectRatio: `${vbW} / ${vbH}`,
                }
              : { width: `${zoom * 100}%`, height: "auto" }
          }
          className="block bg-[#f7f5f2] mx-auto"
          role="img"
          aria-label="Tile layout preview"
        >
          <defs>
            <clipPath id={clipId}>
              <path d={path} />
            </clipPath>
            <pattern
              id={hatchId}
              patternUnits="userSpaceOnUse"
              width={hatchSize}
              height={hatchSize}
              patternTransform="rotate(45)"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2={hatchSize}
                stroke="#9f403d"
                strokeWidth={Math.max(1.5, maxDim / 400)}
                strokeOpacity="0.45"
              />
            </pattern>
          </defs>

          <path d={path} fill="#efeae3" />

          {!isDense && (
            <g clipPath={`url(#${clipId})`}>
              {tiles.map((tile) => {
                const paired = pairSet.has(tile.id);
                const isCut = tile.kind === "cut";
                const fill = isCut ? `url(#${hatchId})` : "rgba(180, 83, 9, 0.18)";
                const stroke = isCut
                  ? paired
                    ? "rgba(15, 118, 110, 0.9)"
                    : "rgba(159, 64, 61, 0.75)"
                  : "rgba(180, 83, 9, 0.55)";
                return (
                  <rect
                    key={tile.id}
                    x={tile.x}
                    y={tile.y}
                    width={tile.w}
                    height={tile.h}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={Math.max(1, Math.min(tile.w, tile.h) / (paired ? 50 : 80))}
                  />
                );
              })}
            </g>
          )}

          <path d={path} fill="none" stroke="#1c1917" strokeWidth={Math.max(2, pad * 0.12)} />

          {widthLabel && (
            <text
              x={room.width / 2}
              y={-(topExtra * 0.42)}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#57534e"
              fontSize={labelSize}
              fontWeight="600"
              fontFamily="var(--font-sans), sans-serif"
            >
              {widthLabel}
            </text>
          )}

          {heightLabel && (
            <text
              x={-(leftExtra * 0.48)}
              y={room.height / 2}
              textAnchor="middle"
              dominantBaseline="central"
              transform={`rotate(-90 ${-(leftExtra * 0.48)} ${room.height / 2})`}
              fill="#57534e"
              fontSize={labelSize}
              fontWeight="600"
              fontFamily="var(--font-sans), sans-serif"
            >
              {heightLabel}
            </text>
          )}

          {room.notch && (
            <text
              x={
                room.notch.corner === "NW" || room.notch.corner === "SW"
                  ? room.notch.width / 2
                  : room.width - room.notch.width / 2
              }
              y={
                room.notch.corner === "NW" || room.notch.corner === "NE"
                  ? room.notch.height / 2
                  : room.height - room.notch.height / 2
              }
              textAnchor="middle"
              dominantBaseline="central"
              fill="#78716c"
              fontSize={Math.max(labelSize * 0.75, 11)}
              fontWeight="600"
              fontFamily="var(--font-sans), sans-serif"
            >
              Notch {formatUnit(room.notch.width)} × {formatUnit(room.notch.height)}
            </text>
          )}

          {room.curve && (() => {
            const activeEntries = (["N", "S", "W", "E"] as const)
              .map((side) => ({ side, depth: room.curve!.depths[side] ?? 0 }))
              .filter((e) => e.depth > 0);
            if (activeEntries.length === 0) return null;
            const dash = Math.max(4, maxDim * 0.012);
            return (
              <g>
                <g clipPath={`url(#${clipId})`}>
                  {activeEntries.map(({ side, depth }) => {
                    const x1 = side === "W" ? depth : side === "E" ? room.width - depth : 0;
                    const y1 = side === "N" ? depth : side === "S" ? room.height - depth : 0;
                    const x2 = side === "W" ? depth : side === "E" ? room.width - depth : room.width;
                    const y2 = side === "N" ? depth : side === "S" ? room.height - depth : room.height;
                    return (
                      <line
                        key={side}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#78716c"
                        strokeOpacity="0.4"
                        strokeWidth={Math.max(1.5, pad * 0.08)}
                        strokeDasharray={`${dash} ${dash}`}
                      />
                    );
                  })}
                </g>
                {activeEntries.map(({ side, depth }) => {
                  const labelX =
                    side === "W"
                      ? depth * 0.52
                      : side === "E"
                        ? room.width - depth * 0.52
                        : room.width / 2;
                  const labelY =
                    side === "N"
                      ? depth * 0.52
                      : side === "S"
                        ? room.height - depth * 0.52
                        : room.height / 2;
                  return (
                    <text
                      key={side}
                      x={labelX}
                      y={labelY}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#78716c"
                      fontSize={Math.max(labelSize * 0.68, 11)}
                      fontWeight="600"
                      fontFamily="var(--font-sans), sans-serif"
                    >
                      {activeEntries.length === 1 ? `Curve ${formatUnit(depth)}` : formatUnit(depth)}
                    </text>
                  );
                })}
              </g>
            );
          })()}
        </svg>
      </div>

      {isDense && (
        <p className="px-4 py-2 text-xs text-amber-800 bg-amber-50 border-t border-amber-100">
          Layout calculations are exact ({tiles.length.toLocaleString()} pieces), though individual tile lines are hidden at this extreme density for smooth performance.
        </p>
      )}

      <div className="flex flex-wrap gap-4 px-4 py-3 border-t border-gray-100 text-[11px] uppercase tracking-wider text-gray-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-accent/30 border border-accent/60" />
          Uncut
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm border border-[#9f403d]/70 bg-[repeating-linear-gradient(45deg,#9f403d_0_2px,transparent_2px_4px)]" />
          Cut
        </span>
        <span className="inline-flex items-center gap-1.5" title="Combines leftover pieces from other cuts to save tiles">
          <span className="h-3 w-3 rounded-sm border-2 border-teal-700 bg-[repeating-linear-gradient(45deg,#9f403d_0_2px,transparent_2px_4px)]" />
          Reused off-cuts
        </span>
      </div>
    </div>
  );
}
