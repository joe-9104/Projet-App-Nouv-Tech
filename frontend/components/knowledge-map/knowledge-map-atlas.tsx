"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { LocateFixed, Minus, Plus, RotateCcw } from "lucide-react";
import type {
  ConceptEdge,
  EnrichedConcept,
} from "@/features/analytics/use-learner-model";
import { CONFIDENCE_LABEL, MASTERY_META, MIN_OBSERVATIONS } from "@/lib/mastery";
import { clamp, cn } from "@/lib/utils";
import type { AtlasRegion } from "@/mocks/learning-extra";
import type { ConfidenceLevel, MasteryState } from "@/types/learning";

const MIN_SCALE = 0.65;
const MAX_SCALE = 2.3;
const NODE_RADIUS = 23;
const CONFIDENCE_RADIUS = 29;
const SELECTED_HALO_RADIUS = 35;

interface CameraState {
  tx: number;
  ty: number;
  scale: number;
}

const DEFAULT_CAMERA: CameraState = { tx: 0, ty: 0, scale: 1 };

const NODE_STYLE: Record<
  MasteryState,
  { fill: string; stroke: string; text: string; dashed?: boolean }
> = {
  high: {
    fill: "#eaf5f1",
    stroke: "var(--color-mastery-high)",
    text: "#1e6e58",
  },
  developing: {
    fill: "#fdf6e7",
    stroke: "var(--color-mastery-developing)",
    text: "#8a5f14",
  },
  low: {
    fill: "#faeeed",
    stroke: "var(--color-mastery-low)",
    text: "#a4574f",
  },
  unknown: {
    fill: "#ffffff",
    stroke: "var(--color-mastery-unknown)",
    text: "var(--color-fg-3)",
    dashed: true,
  },
};

const CONFIDENCE_SEGMENTS: Record<ConfidenceLevel, number> = {
  insufficient: 0,
  low: 1,
  moderate: 2,
  high: 3,
};

const CONFIDENCE_ARC_ANGLES: [number, number][] = [
  [-82, 22],
  [38, 142],
  [158, 262],
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

/** Splits long concept names into up to 2 balanced lines for crisp SVG legibility. */
function splitLabelLines(name: string): string[] {
  if (name.length <= 19) return [name];
  const words = name.split(" ");
  if (words.length <= 1) return [name];
  const mid = Math.ceil(name.length / 2);
  let line1 = "";
  let line2 = "";
  for (const w of words) {
    if (!line1 || (line1 + " " + w).length <= mid + 2) {
      line1 = line1 ? `${line1} ${w}` : w;
    } else {
      line2 = line2 ? `${line2} ${w}` : w;
    }
  }
  return line2 ? [line1, line2] : [line1];
}

function edgePath(
  a: { x: number; y: number },
  b: { x: number; y: number },
  crossCourse: boolean,
): { d: string; midX: number; midY: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 1;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;

  if (!crossCourse) {
    return {
      d: `M ${a.x} ${a.y} L ${b.x} ${b.y}`,
      midX: mx,
      midY: my,
    };
  }

  // Gentle arc perpendicular to the chord for cross-course conceptual bridges
  const offset = clamp(dist * 0.11, 18, 42);
  const nx = -dy / dist;
  const ny = dx / dist;
  const cx = mx + nx * offset;
  const cy = my + ny * offset;

  // True midpoint on quadratic bezier at t = 0.5
  const midX = 0.25 * a.x + 0.5 * cx + 0.25 * b.x;
  const midY = 0.25 * a.y + 0.5 * cy + 0.25 * b.y;

  return {
    d: `M ${a.x} ${a.y} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x} ${b.y}`,
    midX,
    midY,
  };
}

export interface AtlasFocusTarget {
  conceptId: string;
  nonce: number;
}

export function KnowledgeMapAtlas({
  concepts,
  edges,
  regions,
  positions,
  viewBox,
  courseFilter,
  visibleStates,
  selectedConceptId,
  focusTarget,
  onSelectConcept,
}: {
  concepts: EnrichedConcept[];
  edges: ConceptEdge[];
  regions: AtlasRegion[];
  positions: Record<string, { x: number; y: number }>;
  viewBox: { readonly width: number; readonly height: number };
  courseFilter: string;
  visibleStates: Set<MasteryState>;
  selectedConceptId: string | null;
  focusTarget: AtlasFocusTarget | null;
  onSelectConcept: (conceptId: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const cameraRef = useRef<CameraState>(DEFAULT_CAMERA);
  const animFrameRef = useRef<number | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originTx: number;
    originTy: number;
    moved: boolean;
  } | null>(null);

  const [camera, setCamera] = useState<CameraState>(DEFAULT_CAMERA);
  const [isDragging, setIsDragging] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const setCameraSync = useCallback((next: CameraState) => {
    cameraRef.current = next;
    setCamera(next);
  }, []);

  const cancelAnimation = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  }, []);

  const animateCameraTo = useCallback(
    (target: CameraState) => {
      cancelAnimation();
      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (prefersReduced) {
        setCameraSync(target);
        return;
      }

      const start = { ...cameraRef.current };
      const startTime = performance.now();
      const duration = 300;

      const step = (now: number) => {
        const t = clamp((now - startTime) / duration, 0, 1);
        // Ease-out quart
        const eased = 1 - (1 - t) ** 4;
        setCameraSync({
          tx: start.tx + (target.tx - start.tx) * eased,
          ty: start.ty + (target.ty - start.ty) * eased,
          scale: start.scale + (target.scale - start.scale) * eased,
        });
        if (t < 1) {
          animFrameRef.current = requestAnimationFrame(step);
        } else {
          animFrameRef.current = null;
        }
      };

      animFrameRef.current = requestAnimationFrame(step);
    },
    [cancelAnimation, setCameraSync],
  );

  useEffect(() => cancelAnimation, [cancelAnimation]);

  const centerOnPoint = useCallback(
    (x: number, y: number, targetScale?: number) => {
      const nextScale = clamp(
        targetScale ?? Math.max(cameraRef.current.scale, 1.25),
        MIN_SCALE,
        MAX_SCALE,
      );
      animateCameraTo({
        scale: nextScale,
        tx: viewBox.width / 2 - x * nextScale,
        ty: viewBox.height / 2 - y * nextScale,
      });
    },
    [animateCameraTo, viewBox.height, viewBox.width],
  );

  // Smoothly focus when requested by Search, Related Concepts chip, or ?concept= query param
  useEffect(() => {
    if (!focusTarget) return;
    const pos = positions[focusTarget.conceptId];
    if (!pos) return;
    centerOnPoint(pos.x, pos.y, 1.32);
  }, [focusTarget, positions, centerOnPoint]);

  // Smoothly frame a single course constellation when course filter changes
  const prevCourseRef = useRef<string>(courseFilter);
  useEffect(() => {
    if (prevCourseRef.current === courseFilter) return;
    prevCourseRef.current = courseFilter;

    if (courseFilter === "all") {
      animateCameraTo(DEFAULT_CAMERA);
      return;
    }
    const region = regions.find((r) => r.courseId === courseFilter);
    if (!region) return;
    const cx = region.x + region.width / 2;
    const cy = region.y + region.height / 2;
    centerOnPoint(cx, cy, 1.38);
  }, [courseFilter, regions, animateCameraTo, centerOnPoint]);

  // Zoom around viewBox center for +/- buttons
  const zoomBy = useCallback(
    (factor: number) => {
      const cur = cameraRef.current;
      const nextScale = clamp(cur.scale * factor, MIN_SCALE, MAX_SCALE);
      if (Math.abs(nextScale - cur.scale) < 0.001) return;
      const cx = viewBox.width / 2;
      const cy = viewBox.height / 2;
      const ratio = nextScale / cur.scale;
      animateCameraTo({
        scale: nextScale,
        tx: cx - (cx - cur.tx) * ratio,
        ty: cy - (cy - cur.ty) * ratio,
      });
    },
    [animateCameraTo, viewBox.height, viewBox.width],
  );

  const resetView = useCallback(() => {
    animateCameraTo(DEFAULT_CAMERA);
  }, [animateCameraTo]);

  // Non-passive wheel listener for smooth cursor-anchored zooming without page scroll
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const svg = svgRef.current;
      if (!svg) return;
      cancelAnimation();

      const rect = svg.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const k = Math.min(rect.width / viewBox.width, rect.height / viewBox.height);
      const ox = (rect.width - viewBox.width * k) / 2;
      const oy = (rect.height - viewBox.height * k) / 2;
      const vx = (e.clientX - rect.left - ox) / k;
      const vy = (e.clientY - rect.top - oy) / k;

      const cur = cameraRef.current;
      const zoomFactor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const nextScale = clamp(cur.scale * zoomFactor, MIN_SCALE, MAX_SCALE);
      const ratio = nextScale / cur.scale;

      setCameraSync({
        scale: nextScale,
        tx: vx - (vx - cur.tx) * ratio,
        ty: vy - (vy - cur.ty) * ratio,
      });
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [cancelAnimation, setCameraSync, viewBox.height, viewBox.width]);

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    // Do not start canvas drag if user clicked directly on a concept node button
    if ((e.target as Element | null)?.closest("[data-concept-node='true']")) {
      return;
    }
    cancelAnimation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originTx: cameraRef.current.tx,
      originTy: cameraRef.current.ty,
      moved: false,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const svg = svgRef.current;
    if (!svg) return;

    const dxPx = e.clientX - drag.startX;
    const dyPx = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dxPx, dyPx) > 3) {
      drag.moved = true;
    }

    const rect = svg.getBoundingClientRect();
    const k = Math.min(rect.width / viewBox.width, rect.height / viewBox.height) || 1;
    setCameraSync({
      ...cameraRef.current,
      tx: drag.originTx + dxPx / k,
      ty: drag.originTy + dyPx / k,
    });
  };

  const handlePointerUp = (e: PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setIsDragging(false);
  };

  const conceptMap = useMemo(
    () => new Map(concepts.map((c) => [c.id, c])),
    [concepts],
  );

  const matchingConceptIds = useMemo(() => {
    const ids = new Set<string>();
    for (const c of concepts) {
      const courseOk = courseFilter === "all" || c.courseId === courseFilter;
      const stateOk = visibleStates.has(c.state);
      if (courseOk && stateOk) ids.add(c.id);
    }
    return ids;
  }, [concepts, courseFilter, visibleStates]);

  const activeFocusId = hoveredId ?? selectedConceptId;
  const activeNeighborSet = useMemo(() => {
    if (!activeFocusId) return null;
    const c = conceptMap.get(activeFocusId);
    if (!c) return null;
    return new Set<string>([c.id, ...c.neighbors]);
  }, [activeFocusId, conceptMap]);

  const countsByCourse = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of concepts) {
      map.set(c.courseId, (map.get(c.courseId) ?? 0) + 1);
    }
    return map;
  }, [concepts]);

  const handleNodeKeyDown = (e: KeyboardEvent<SVGGElement>, id: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelectConcept(id);
    }
  };

  const zoomPercent = Math.round(camera.scale * 100);
  const selectedPos = selectedConceptId ? positions[selectedConceptId] : null;

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative flex h-[540px] w-full select-none flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-xs lg:h-[640px]",
        isDragging ? "cursor-grabbing" : "cursor-grab",
      )}
    >
      {/* Subtle architectural dot/hairline backdrop */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 hairline-grid opacity-80"
      />

      {/* Interactive SVG Canvas */}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${viewBox.width} ${viewBox.height}`}
        preserveAspectRatio="xMidYMid meet"
        role="region"
        aria-label="Interactive academic Knowledge Map showing concepts grouped by course constellation"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative z-10 h-full w-full touch-none outline-none"
      >
        <defs>
          <filter id="km-selected-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow
              dx="0"
              dy="2"
              stdDeviation="4"
              floodColor="#f5b91b"
              floodOpacity="0.28"
            />
          </filter>
          <filter id="km-node-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow
              dx="0"
              dy="1.5"
              stdDeviation="2"
              floodColor="#111214"
              floodOpacity="0.06"
            />
          </filter>
        </defs>

        <g
          transform={`translate(${camera.tx.toFixed(2)}, ${camera.ty.toFixed(2)}) scale(${camera.scale.toFixed(4)})`}
        >
          {/* 1. Course Constellation Regions */}
          <g aria-label="Course constellations">
            {regions.map((region) => {
              const dimmed =
                courseFilter !== "all" && courseFilter !== region.courseId;
              const isFocusedCourse = courseFilter === region.courseId;
              const count = countsByCourse.get(region.courseId) ?? 0;
              const labelX =
                region.labelAlign === "right"
                  ? region.x + region.width - 16
                  : region.x + 16;
              const anchor = region.labelAlign === "right" ? "end" : "start";

              return (
                <g
                  key={region.courseId}
                  style={{
                    opacity: dimmed ? 0.25 : 1,
                    transition: "opacity 180ms ease-out",
                  }}
                >
                  <rect
                    x={region.x}
                    y={region.y}
                    width={region.width}
                    height={region.height}
                    rx={14}
                    fill={isFocusedCourse ? "rgba(255, 248, 230, 0.45)" : "rgba(247, 247, 245, 0.68)"}
                    stroke={isFocusedCourse ? "var(--color-gold-line)" : "var(--color-line)"}
                    strokeWidth={isFocusedCourse ? 1.5 : 1}
                    strokeDasharray={isFocusedCourse ? undefined : "5 5"}
                  />
                  <text
                    x={labelX}
                    y={region.y + 24}
                    textAnchor={anchor}
                    className="fill-fg font-mono text-[11px] font-semibold tracking-[0.06em]"
                  >
                    {region.code}
                    <tspan className="fill-fg-3 font-sans font-normal tracking-normal">
                      {"  ·  "}
                      {region.title} ({count})
                    </tspan>
                  </text>
                </g>
              );
            })}
          </g>

          {/* 2. Prerequisite & Cross-Course Bridge Edges */}
          <g aria-label="Concept relationships">
            {edges.map((edge) => {
              const p1 = positions[edge.source];
              const p2 = positions[edge.target];
              if (!p1 || !p2) return null;

              const sourceMatches = matchingConceptIds.has(edge.source);
              const targetMatches = matchingConceptIds.has(edge.target);
              const edgeMatchesFilter = sourceMatches || targetMatches;

              const isConnectedToFocus =
                activeFocusId !== null &&
                (edge.source === activeFocusId || edge.target === activeFocusId);

              const { d, midX, midY } = edgePath(p1, p2, edge.crossCourse);

              let stroke = edge.crossCourse ? "#d9a441" : "#cfd1d6";
              let strokeWidth = edge.crossCourse ? 1.4 : 1.3;
              let opacity = edgeMatchesFilter ? (edge.crossCourse ? 0.58 : 0.72) : 0.14;

              if (activeFocusId) {
                if (isConnectedToFocus) {
                  stroke = edge.crossCourse ? "#c48c19" : "#25272b";
                  strokeWidth = edge.crossCourse ? 2.2 : 2;
                  opacity = 0.95;
                } else {
                  opacity = edgeMatchesFilter ? 0.2 : 0.08;
                }
              }

              return (
                <g key={edge.id} style={{ transition: "opacity 160ms ease-out" }}>
                  <path
                    d={d}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    strokeDasharray={edge.crossCourse ? "5 4" : undefined}
                    strokeLinecap="round"
                    opacity={opacity}
                  />
                  {edge.crossCourse && isConnectedToFocus && (
                    <g transform={`translate(${midX.toFixed(1)}, ${midY.toFixed(1)})`}>
                      <circle
                        r={5}
                        fill="#fff8e6"
                        stroke="#c48c19"
                        strokeWidth={1.3}
                      />
                      <circle r={1.8} fill="#c48c19" />
                    </g>
                  )}
                </g>
              );
            })}
          </g>

          {/* 3. Concept Nodes */}
          <g aria-label="Concepts">
            {concepts.map((concept) => {
              const pos = positions[concept.id];
              if (!pos) return null;

              const style = NODE_STYLE[concept.state];
              const matchesFilter = matchingConceptIds.has(concept.id);
              const isSelected = concept.id === selectedConceptId;
              const isHovered = concept.id === hoveredId;
              const isNeighbor =
                activeNeighborSet !== null &&
                activeNeighborSet.has(concept.id) &&
                concept.id !== activeFocusId;

              let nodeOpacity = matchesFilter ? 1 : 0.2;
              if (activeFocusId && !isSelected && !isHovered && !isNeighbor) {
                nodeOpacity = matchesFilter ? 0.34 : 0.14;
              }

              const filledTicks = CONFIDENCE_SEGMENTS[concept.confidence];
              const lines = splitLabelLines(concept.name);
              const isUnknown = concept.state === "unknown";
              const missingObs = Math.max(0, MIN_OBSERVATIONS - concept.observations);

              const ariaLabel = isUnknown
                ? `${concept.name}, ${concept.courseCode}, Unknown mastery, ${concept.observations} of ${MIN_OBSERVATIONS} observations recorded, needs ${missingObs} more to calibrate, ${CONFIDENCE_LABEL[concept.confidence]}`
                : `${concept.name}, ${concept.courseCode}, ${MASTERY_META[concept.state].label}, ${concept.accuracy} percent accuracy, ${concept.observations} observations, ${CONFIDENCE_LABEL[concept.confidence]}`;

              return (
                <g
                  key={concept.id}
                  data-concept-node="true"
                  transform={`translate(${pos.x}, ${pos.y})`}
                  role="button"
                  tabIndex={matchesFilter ? 0 : -1}
                  aria-pressed={isSelected}
                  aria-label={ariaLabel}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectConcept(concept.id);
                  }}
                  onKeyDown={(e) => handleNodeKeyDown(e, concept.id)}
                  onMouseEnter={() => setHoveredId(concept.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === concept.id ? null : prev))}
                  onFocus={() => setHoveredId(concept.id)}
                  onBlur={() => setHoveredId((prev) => (prev === concept.id ? null : prev))}
                  className="cursor-pointer outline-none"
                  style={{
                    opacity: nodeOpacity,
                    transition: "opacity 160ms ease-out",
                  }}
                >
                  {/* Generous invisible hit area for effortless click/tap */}
                  <circle r={38} fill="transparent" />

                  {/* Signature golden selection halo */}
                  {isSelected && (
                    <g filter="url(#km-selected-glow)">
                      <circle
                        r={SELECTED_HALO_RADIUS}
                        fill="rgba(245, 185, 27, 0.12)"
                        stroke="var(--color-gold)"
                        strokeWidth={2}
                      />
                    </g>
                  )}

                  {/* Subtle hover ring when not already selected */}
                  {isHovered && !isSelected && (
                    <circle
                      r={SELECTED_HALO_RADIUS - 1}
                      fill="rgba(17, 18, 20, 0.04)"
                      stroke="var(--color-champagne)"
                      strokeWidth={1.3}
                    />
                  )}

                  {/* Outer Confidence Ring: 3 independent evidence ticks */}
                  <g aria-hidden>
                    {CONFIDENCE_ARC_ANGLES.map(([start, end], idx) => {
                      const active = idx < filledTicks;
                      return (
                        <path
                          key={idx}
                          d={describeArc(0, 0, CONFIDENCE_RADIUS, start, end)}
                          fill="none"
                          stroke={active ? "#25272b" : "#e2e3df"}
                          strokeWidth={active ? 2.4 : 1.5}
                          strokeDasharray={
                            concept.confidence === "insufficient" ? "2 3" : undefined
                          }
                          strokeLinecap="round"
                        />
                      );
                    })}
                  </g>

                  {/* Core Mastery Disc (Unknown = hollow white disc with dashed neutral ring) */}
                  <circle
                    r={NODE_RADIUS}
                    fill={style.fill}
                    stroke={style.stroke}
                    strokeWidth={isUnknown ? 2 : 2.2}
                    strokeDasharray={style.dashed ? "4 3" : undefined}
                    filter="url(#km-node-shadow)"
                  />

                  {/* Center Mastery Value — NEVER "0%" for unknown */}
                  <text
                    y={4}
                    textAnchor="middle"
                    className="pointer-events-none font-mono text-[12px] font-semibold tabular"
                    style={{ fill: style.text }}
                  >
                    {isUnknown || concept.accuracy === null
                      ? "—"
                      : `${concept.accuracy}%`}
                  </text>

                  {/* Concept Name Label with white halo stroke for crisp contrast over edges */}
                  <text
                    y={46}
                    textAnchor="middle"
                    className={cn(
                      "pointer-events-none font-sans text-[11.5px]",
                      isSelected || isHovered
                        ? "fill-fg font-semibold"
                        : "fill-fg font-medium",
                    )}
                    style={{
                      paintOrder: "stroke",
                      stroke: "rgba(255, 255, 255, 0.94)",
                      strokeWidth: 4,
                      strokeLinejoin: "round",
                    }}
                  >
                    {lines.map((line, i) => (
                      <tspan key={i} x={0} dy={i === 0 ? 0 : 13.5}>
                        {line}
                      </tspan>
                    ))}
                  </text>
                </g>
              );
            })}
          </g>
        </g>
      </svg>

      {/* Top-right Zoom & Navigation Controls */}
      <div
        role="toolbar"
        aria-label="Knowledge Map viewport controls"
        className="absolute right-3 top-3 z-20 flex items-center gap-1 rounded-lg border border-line bg-surface/95 p-1 shadow-sm backdrop-blur-[2px]"
      >
        <button
          type="button"
          onClick={() => zoomBy(1 / 1.2)}
          aria-label="Zoom out"
          title="Zoom out"
          className="flex size-8 items-center justify-center rounded-md text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <Minus className="size-3.5" aria-hidden />
        </button>
        <span
          aria-live="polite"
          className="w-11 text-center font-mono text-[11px] font-medium text-fg-2 tabular"
        >
          {zoomPercent}%
        </span>
        <button
          type="button"
          onClick={() => zoomBy(1.2)}
          aria-label="Zoom in"
          title="Zoom in"
          className="flex size-8 items-center justify-center rounded-md text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <Plus className="size-3.5" aria-hidden />
        </button>
        <span aria-hidden className="mx-0.5 h-4 w-px bg-line" />
        {selectedPos && (
          <button
            type="button"
            onClick={() => centerOnPoint(selectedPos.x, selectedPos.y, 1.32)}
            aria-label="Center on selected concept"
            title="Center on selected concept"
            className="flex size-8 items-center justify-center rounded-md text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <LocateFixed className="size-3.5" aria-hidden />
          </button>
        )}
        <button
          type="button"
          onClick={resetView}
          aria-label="Reset map view"
          title="Reset view"
          className="flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <RotateCcw className="size-3.5" aria-hidden />
          <span className="hidden sm:inline">Reset</span>
        </button>
      </div>

      {/* Bottom-left On-Canvas Epistemic Legend (Mastery vs. Confidence) */}
      <div
        aria-label="Map visual legend"
        className="pointer-events-auto absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 rounded-lg border border-line bg-surface/95 px-3.5 py-2 text-[11px] text-fg-2 shadow-sm backdrop-blur-[2px] sm:right-auto"
      >
        {/* Axis 1: Mastery (Fill & Ring) */}
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-fg-3">
            Mastery
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className="size-2.5 rounded-full border-[1.5px] border-mastery-high bg-success-bg"
            />
            High (≥80%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className="size-2.5 rounded-full border-[1.5px] border-mastery-developing bg-warning-bg"
            />
            Developing
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className="size-2.5 rounded-full border-[1.5px] border-mastery-low bg-danger-bg"
            />
            Low (&lt;55%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className="size-2.5 rounded-full border-[1.5px] border-dashed border-mastery-unknown bg-surface"
            />
            Unknown (&lt;{MIN_OBSERVATIONS} obs)
          </span>
        </div>

        <span aria-hidden className="hidden h-3.5 w-px bg-line sm:block" />

        {/* Axis 2: Confidence (Outer Ticks) + Bridges */}
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
              <path
                d={describeArc(8, 8, 6.2, -80, 20)}
                fill="none"
                stroke="#25272b"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <path
                d={describeArc(8, 8, 6.2, 40, 140)}
                fill="none"
                stroke="#25272b"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <path
                d={describeArc(8, 8, 6.2, 160, 260)}
                fill="none"
                stroke="#d6d7d4"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <circle cx="8" cy="8" r="3.4" fill="#f7f7f5" stroke="#b9bcc3" strokeWidth="1" />
            </svg>
            <span>Outer arcs = Confidence</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className="inline-block w-4 border-t-[1.5px] border-dashed border-champagne"
            />
            Cross-course bridge
          </span>
        </div>
      </div>
    </div>
  );
}
