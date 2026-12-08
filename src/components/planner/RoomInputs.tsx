"use client";

import { useState } from "react";
import { ChevronDown, Sparkles } from "lucide-react";
import type { CurveDepths, CurveSide, LengthUnit, NotchCorner, Pattern, RoomShape } from "@/lib/tile-planner";
import { maxSideCurveDepth, polygonToPath, roomPolygon } from "@/lib/tile-planner";

const FIELD =
  "w-full min-h-11 px-3 py-2 bg-white text-sm text-zinc-900 rounded-xl outline-none border border-gray-200 focus:border-accent focus:ring-1 focus:ring-accent/20";

const ROOM_PRESETS = [
  { label: "Bathroom 6×8 ft", w: 6, h: 8 },
  { label: "Bedroom 12×12 ft", w: 12, h: 12 },
  { label: "Living 20×15 ft", w: 20, h: 15 },
];

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (id: T) => void;
}) {
  return (
    <div className={`grid ${options.length === 3 ? "grid-cols-3" : "grid-cols-2"} gap-1 rounded-xl bg-gray-100 p-1`}>
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
            className={`min-h-9 px-2 text-[11px] font-semibold uppercase tracking-wider rounded-lg transition-colors ${
              active ? "bg-white text-zinc-900 shadow-sm" : "text-gray-600 hover:text-zinc-900"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function NumberField({
  id,
  label,
  value,
  min = 0.1,
  max,
  step = 0.1,
  onChange,
  suffix,
}: {
  id: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (n: number) => void;
  suffix?: string;
}) {
  return (
    <label className="block">
      <span className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
        {label}
      </span>
      <div className="relative">
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          step={step}
          value={Number.isFinite(value) ? value : ""}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className={`${FIELD} ${suffix ? "pr-10" : ""}`}
        />
        {suffix && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500">
            {suffix}
          </span>
        )}
      </div>
    </label>
  );
}

function RoomSilhouette({
  shape,
  width,
  height,
  notchWidth,
  notchHeight,
  notchCorner,
  curveSides,
  curveDepths,
}: {
  shape: RoomShape;
  width: number;
  height: number;
  notchWidth: number;
  notchHeight: number;
  notchCorner: NotchCorner;
  curveSides: CurveSide[];
  curveDepths: Record<CurveSide, number>;
}) {
  const validBase = Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0;
  const w = validBase ? width : 10;
  const h = validBase ? height : 12;
  const nW =
    shape === "l-shape" && Number.isFinite(notchWidth) && notchWidth > 0
      ? Math.min(notchWidth, w * 0.95)
      : 0.1;
  const nH =
    shape === "l-shape" && Number.isFinite(notchHeight) && notchHeight > 0
      ? Math.min(notchHeight, h * 0.95)
      : 0.1;

  const activeSides: CurveSide[] = curveSides.length > 0 ? curveSides : ["N"];
  const rawActiveDepths: CurveDepths = {};
  for (const s of activeSides) {
    rawActiveDepths[s] = curveDepths[s];
  }

  let validCurve = true;
  const previewDepths: CurveDepths = {};
  if (shape === "curved") {
    for (const s of activeSides) {
      const val = curveDepths[s];
      const maxForSide = maxSideCurveDepth(w, h, s, rawActiveDepths);
      if (!Number.isFinite(val) || val <= 0 || val > maxForSide + 0.01) {
        validCurve = false;
      }
      const previewLim = maxSideCurveDepth(w, h, s, previewDepths);
      if (previewLim > 0) {
        previewDepths[s] =
          Number.isFinite(val) && val > 0 ? Math.min(val, previewLim) : Math.min(0.1, previewLim);
      }
    }
  }
  const validDims = validBase && validCurve;

  const room = {
    width: w,
    height: h,
    notch: shape === "l-shape" ? { width: nW, height: nH, corner: notchCorner } : null,
    curve: shape === "curved" ? { depths: previewDepths } : null,
  };
  const d = polygonToPath(roomPolygon(room));
  const pad = Math.max(w, h) * 0.08;

  return (
    <svg
      viewBox={`${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`}
      className={`w-full h-20 ${validDims ? "text-amber-700" : "text-red-400"}`}
      aria-hidden
    >
      <path d={d} fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth={pad * 0.15} />
    </svg>
  );
}

const CORNERS: { id: NotchCorner; label: string }[] = [
  { id: "NW", label: "NW" },
  { id: "NE", label: "NE" },
  { id: "SW", label: "SW" },
  { id: "SE", label: "SE" },
];

const CURVE_SIDES: { id: CurveSide; label: string }[] = [
  { id: "N", label: "Top" },
  { id: "S", label: "Bottom" },
  { id: "W", label: "Left" },
  { id: "E", label: "Right" },
];

export function RoomInputs({
  shape,
  unit,
  roomWidth,
  roomHeight,
  notchWidth,
  notchHeight,
  notchCorner,
  curveSides,
  curveDepths,
  groutMm,
  pattern,
  rotate,
  canRotate,
  offsetXMm,
  offsetYMm,
  pitchXMm,
  pitchYMm,
  breakageBuffer,
  onShape,
  onUnit,
  onRoomWidth,
  onRoomHeight,
  onNotchWidth,
  onNotchHeight,
  onNotchCorner,
  onCurveDepth,
  onToggleCurveSide,
  onGrout,
  onPattern,
  onRotate,
  onOffsetX,
  onOffsetY,
  onBuffer,
  onMinimizeWaste,
  onApplyPreset,
  canMinimize,
}: {
  shape: RoomShape;
  unit: LengthUnit;
  roomWidth: number;
  roomHeight: number;
  notchWidth: number;
  notchHeight: number;
  notchCorner: NotchCorner;
  curveSides: CurveSide[];
  curveDepths: Record<CurveSide, number>;
  groutMm: number;
  pattern: Pattern;
  rotate: boolean;
  canRotate: boolean;
  offsetXMm: number;
  offsetYMm: number;
  pitchXMm: number;
  pitchYMm: number;
  breakageBuffer: number;
  onShape: (s: RoomShape) => void;
  onUnit: (u: LengthUnit) => void;
  onRoomWidth: (n: number) => void;
  onRoomHeight: (n: number) => void;
  onNotchWidth: (n: number) => void;
  onNotchHeight: (n: number) => void;
  onNotchCorner: (c: NotchCorner) => void;
  onCurveDepth: (side: CurveSide, n: number) => void;
  onToggleCurveSide: (s: CurveSide) => void;
  onGrout: (n: number) => void;
  onPattern: (p: Pattern) => void;
  onRotate: (v: boolean) => void;
  onOffsetX: (n: number) => void;
  onOffsetY: (n: number) => void;
  onBuffer: (n: number) => void;
  onMinimizeWaste: () => void;
  onApplyPreset?: (widthFt: number, heightFt: number) => void;
  canMinimize?: boolean;
}) {
  const unitLabel = unit === "ft" ? "ft" : "m";
  const safePitchX = Number.isFinite(pitchXMm) ? pitchXMm : 100;
  const safePitchY = Number.isFinite(pitchYMm) ? pitchYMm : 100;
  const maxX = Math.max(0, Math.round(safePitchX) - 1);
  const maxY = Math.max(0, Math.round(safePitchY) - 1);

  const activeCurveSides: CurveSide[] = curveSides.length > 0 ? curveSides : ["N"];
  const activeDepthMap: CurveDepths = {};
  for (const s of activeCurveSides) {
    activeDepthMap[s] = curveDepths[s];
  }
  const orderedActiveCurveOptions = CURVE_SIDES.filter((s) => activeCurveSides.includes(s.id));

  const [showAdvanced, setShowAdvanced] = useState(false);

  return (
    <div className="space-y-6">
      {/* ── Quick Estimate (always visible) ── */}
      <section className="space-y-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Room</p>
        <Segmented
          value={shape}
          onChange={onShape}
          options={[
            { id: "rectangle", label: "Rectangle" },
            { id: "l-shape", label: "L-shape" },
            { id: "curved", label: "Curved" },
          ]}
        />
        <Segmented
          value={unit}
          onChange={onUnit}
          options={[
            { id: "ft", label: "Feet" },
            { id: "m", label: "Metres" },
          ]}
        />

        {onApplyPreset && (
          <div className="flex flex-wrap gap-1.5">
            {ROOM_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onApplyPreset(preset.w, preset.h)}
                className="px-2.5 py-1 rounded-full bg-gray-100 hover:bg-amber-500/15 text-[10px] font-semibold text-gray-700 hover:text-amber-900 border border-gray-200 transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <NumberField
            id="room-width"
            label="Width"
            value={roomWidth}
            suffix={unitLabel}
            onChange={onRoomWidth}
          />
          <NumberField
            id="room-length"
            label="Length"
            value={roomHeight}
            suffix={unitLabel}
            onChange={onRoomHeight}
          />
        </div>

        {shape === "l-shape" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <NumberField
                id="notch-width"
                label="Notch width"
                value={notchWidth}
                suffix={unitLabel}
                onChange={onNotchWidth}
              />
              <NumberField
                id="notch-length"
                label="Notch length"
                value={notchHeight}
                suffix={unitLabel}
                onChange={onNotchHeight}
              />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                Missing corner
              </p>
              <div className="grid grid-cols-4 gap-1">
                {CORNERS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={notchCorner === c.id}
                    onClick={() => onNotchCorner(c.id)}
                    className={`min-h-9 text-[11px] font-bold rounded-lg border transition-colors ${
                      notchCorner === c.id
                        ? "bg-zinc-900 text-white border-zinc-900"
                        : "bg-white text-gray-600 border-gray-200 hover:border-amber-700/40"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {shape === "curved" && (
          <>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  Curved walls
                </p>
                <span className="text-[10px] text-gray-500">Select 1–4</span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {CURVE_SIDES.map((s) => {
                  const active = activeCurveSides.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onToggleCurveSide(s.id)}
                      className={`min-h-9 text-[11px] font-bold rounded-lg border transition-colors ${
                        active
                          ? "bg-zinc-900 text-white border-zinc-900"
                          : "bg-white text-gray-600 border-gray-200 hover:border-amber-700/40"
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`grid ${orderedActiveCurveOptions.length === 1 ? "grid-cols-1" : "grid-cols-2"} gap-3`}>
              {orderedActiveCurveOptions.map((s) => {
                const maxRaw = maxSideCurveDepth(roomWidth, roomHeight, s.id, activeDepthMap);
                const maxLabel = Math.max(0, Math.round(maxRaw * 100) / 100);
                return (
                  <div key={s.id}>
                    <NumberField
                      id={`curve-depth-${s.id}`}
                      label={`${s.label} curve`}
                      value={curveDepths[s.id]}
                      suffix={unitLabel}
                      onChange={(n) => onCurveDepth(s.id, n)}
                    />
                    {maxLabel > 0 && (
                      <p className="text-[11px] text-gray-500 mt-1">
                        Max {maxLabel} {unitLabel}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        <div className="rounded-xl border border-gray-100 bg-gray-50/80 p-2">
          <RoomSilhouette
            shape={shape}
            width={roomWidth}
            height={roomHeight}
            notchWidth={notchWidth}
            notchHeight={notchHeight}
            notchCorner={notchCorner}
            curveSides={activeCurveSides}
            curveDepths={curveDepths}
          />
        </div>
      </section>

      {/* ── Pattern (always visible) ── */}
      <section className="space-y-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Pattern</p>
        <Segmented
          value={pattern}
          onChange={onPattern}
          options={[
            { id: "straight", label: "Straight" },
            { id: "brick", label: "Brick" },
          ]}
        />
      </section>

      {/* ── Safety / Extra Spare Tiles (always visible) ── */}
      <section className="space-y-2">
        <label className="block">
          <span className="flex justify-between text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
            <span>Safety / Extra Spare Tiles</span>
            <span className="normal-case tracking-normal text-gray-600 font-bold">{Math.round(breakageBuffer * 100)}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={20}
            step={1}
            value={Math.round(breakageBuffer * 100)}
            onChange={(e) => onBuffer(Number(e.target.value) / 100)}
            className="w-full accent-accent cursor-pointer"
          />
        </label>
        <p className="text-[11px] text-gray-500 leading-relaxed">
          {shape === "curved"
            ? "Curved cuts have higher breakage — 10–15% spare tiles are recommended. Cut waste is already included."
            : "Add extra tiles for any on-site breakage. Cut waste is already included."}
        </p>
      </section>

      {/* ── Advanced / Contractor Settings (collapsible accordion) ── */}
      <section>
        <button
          type="button"
          aria-expanded={showAdvanced}
          aria-controls="planner-advanced-settings"
          onClick={() => setShowAdvanced((v) => !v)}
          className="w-full flex items-center justify-between gap-2 min-h-11 px-3 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 transition-colors"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-600">
            Advanced / Contractor Settings
          </span>
          <ChevronDown
            className={`w-4 h-4 text-gray-500 shrink-0 transition-transform duration-200 ${
              showAdvanced ? "rotate-180" : ""
            }`}
          />
        </button>

        {showAdvanced && (
          <div id="planner-advanced-settings" className="pt-4 space-y-4">
            {/* Grout joint */}
            <NumberField
              id="grout"
              label="Grout joint (0–25 mm)"
              value={groutMm}
              min={0}
              max={25}
              step={0.5}
              suffix="mm"
              onChange={onGrout}
            />

            {/* Rotate tile */}
            <label className="flex items-center justify-between gap-3 min-h-11 px-3 rounded-xl border border-gray-200 bg-white">
              <span className="text-sm font-medium text-zinc-800">Rotate tile 90&deg;</span>
              <input
                type="checkbox"
                checked={rotate}
                disabled={!canRotate}
                onChange={(e) => onRotate(e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
            </label>
            {!canRotate && (
              <p className="text-[11px] text-gray-500">Square tiles look the same when rotated.</p>
            )}

            {/* Shift Layout sliders */}
            <div className="space-y-2">
              <label className="block">
                <span className="flex justify-between text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                  <span>Shift Layout X</span>
                  <span className="normal-case tracking-normal text-gray-600 font-mono">
                    {Math.round(offsetXMm)} mm
                  </span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={maxX}
                  value={Math.min(Math.round(offsetXMm), maxX)}
                  onChange={(e) => onOffsetX(Number(e.target.value))}
                  className="w-full accent-accent cursor-pointer"
                />
              </label>
              <label className="block">
                <span className="flex justify-between text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                  <span>Shift Layout Y</span>
                  <span className="normal-case tracking-normal text-gray-600 font-mono">
                    {Math.round(offsetYMm)} mm
                  </span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={maxY}
                  value={Math.min(Math.round(offsetYMm), maxY)}
                  onChange={(e) => onOffsetY(Number(e.target.value))}
                  className="w-full accent-accent cursor-pointer"
                />
              </label>
            </div>

            {/* Minimize waste */}
            <button
              type="button"
              onClick={onMinimizeWaste}
              disabled={!canMinimize}
              className="w-full min-h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500/15 text-amber-900 text-xs font-semibold uppercase tracking-widest hover:bg-zinc-900 hover:text-white transition-colors disabled:opacity-40"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Minimize waste
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
