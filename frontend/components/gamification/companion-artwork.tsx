"use client";

import { useId } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn, clamp } from "@/lib/utils";
import type { CompanionMood } from "@/types/gamification";

export interface CompanionArtworkProps {
  level: number;
  mood: CompanionMood;
  size?: "sm" | "md" | "lg";
  reactionKey?: number;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CompanionArtworkProps["size"]>, string> = {
  sm: "size-14",
  md: "size-32",
  lg: "size-[188px]",
};

const ASTROLABE_TICKS = Array.from({ length: 12 }, (_, idx) => idx * 30);

export function CompanionArtwork({
  level,
  mood,
  size = "lg",
  reactionKey = 0,
  className,
}: CompanionArtworkProps) {
  const uid = useId();
  const prefersReduced = useReducedMotion();
  const stage = clamp(Math.round(level), 1, 5);
  const isCompact = size === "sm";

  const lanternGradId = `minerva-lantern-${uid}`;
  const plinthGradId = `minerva-plinth-${uid}`;

  const breatheDuration = mood === "resting" ? 5.2 : mood === "energized" ? 2.8 : 4;
  const breatheY = prefersReduced || isCompact ? 0 : mood === "energized" ? -2.5 : -1.8;

  const headTilt =
    mood === "curious" ? -4 : mood === "celebrating" ? 2 : 0;

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 select-none items-center justify-center",
        SIZE_CLASSES[size],
        className,
      )}
      role="img"
      aria-label={`Minerva the Scholar Owl, Level ${stage}, mood ${mood}`}
    >
      <motion.svg
        key={reactionKey > 0 ? `react-${reactionKey}` : "idle"}
        viewBox="0 0 200 200"
        className="size-full overflow-visible"
        initial={reactionKey > 0 && !prefersReduced ? { scale: 0.96 } : false}
        animate={{ scale: 1 }}
        transition={{ duration: 0.28, ease: [0.25, 1, 0.5, 1] }}
      >
        <defs>
          <radialGradient id={lanternGradId} cx="50%" cy="46%" r="52%">
            <stop offset="0%" stopColor="#F5B91B" stopOpacity={stage >= 5 ? "0.26" : "0.2"} />
            <stop offset="62%" stopColor="#FFF8E6" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FFF8E6" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={plinthGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#25272B" />
            <stop offset="50%" stopColor="#111214" />
            <stop offset="100%" stopColor="#25272B" />
          </linearGradient>
        </defs>

        {/* Architectural baseline coordinate ring */}
        <circle
          cx="100"
          cy="102"
          r="84"
          fill="none"
          stroke="#E5E5E2"
          strokeWidth={isCompact ? 1.6 : 1}
          strokeDasharray="3 5"
        />

        {/* Lv. 5 — Concentric Golden Astrolabe Halo */}
        {stage >= 5 && (
          <motion.g
            style={{ transformOrigin: "100px 102px" }}
            animate={prefersReduced || isCompact ? undefined : { rotate: 360 }}
            transition={{ duration: 64, repeat: Infinity, ease: "linear" }}
          >
            <circle cx="100" cy="102" r="76" fill="none" stroke="#D9A441" strokeWidth="1.25" opacity="0.85" />
            <circle
              cx="100"
              cy="102"
              r="65"
              fill="none"
              stroke="#F5B91B"
              strokeWidth="1.15"
              strokeDasharray="5 7"
              opacity="0.9"
            />
            {ASTROLABE_TICKS.map((deg) => (
              <line
                key={deg}
                x1="100"
                y1="26"
                x2="100"
                y2={deg % 90 === 0 ? "34" : "31"}
                stroke={deg % 90 === 0 ? "#F5B91B" : "#D9A441"}
                strokeWidth={deg % 90 === 0 ? "1.6" : "1"}
                transform={`rotate(${deg} 100 102)`}
              />
            ))}
            {/* Cardinal astrolabe diamond nodes */}
            {[0, 90, 180, 270].map((deg) => (
              <polygon
                key={`node-${deg}`}
                points="100,20 104,25 100,30 96,25"
                fill="#F5B91B"
                transform={`rotate(${deg} 100 102)`}
              />
            ))}
          </motion.g>
        )}

        {/* Lv. 3+ — Golden Lantern Glow Ring */}
        {stage >= 3 && (
          <g>
            <circle cx="100" cy="96" r={stage >= 5 ? 60 : 52} fill={`url(#${lanternGradId})`} />
            <circle
              cx="100"
              cy="96"
              r="49"
              fill="none"
              stroke="#EED58F"
              strokeWidth="1.2"
              strokeDasharray={stage >= 4 ? undefined : "2 4"}
            />
          </g>
        )}

        {/* Celebrating crisp golden ring reaction */}
        {mood === "celebrating" && (
          <motion.circle
            cx="100"
            cy="98"
            r="58"
            fill="none"
            stroke="#F5B91B"
            strokeWidth="1.5"
            initial={prefersReduced ? { opacity: 0.6 } : { opacity: 0.75, scale: 0.9 }}
            animate={prefersReduced ? { opacity: 0.6 } : { opacity: [0.75, 0.25, 0.75], scale: [0.96, 1.05, 0.96] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "100px 98px" }}
          />
        )}

        {/* Perched Architectural Plinth */}
        <g>
          <rect x="44" y="164" width="112" height="5" rx="2.5" fill={`url(#${plinthGradId})`} />
          <rect x="90" y="164" width="20" height="5" rx="2" fill="#F5B91B" />
        </g>

        {/* Minerva Scholar Owl Figure */}
        <motion.g
          style={{ transformOrigin: "100px 164px" }}
          animate={
            breatheY === 0
              ? { y: 0 }
              : { y: [0, breatheY, 0] }
          }
          transition={
            breatheY === 0
              ? undefined
              : { duration: breatheDuration, repeat: Infinity, ease: "easeInOut" }
          }
        >
          <g transform={stage === 1 ? "translate(100 164) scale(0.84) translate(-100 -164)" : undefined}>
            {/* Lv. 4+ — Feathered Scholar Mantle / Cape */}
            {stage >= 4 && (
              <g>
                <path
                  d="M54 114 C46 132 45 148 53 161 L69 156 L131 156 L147 161 C155 148 154 132 146 114 C136 104 122 99 100 99 C78 99 64 104 54 114 Z"
                  fill="#111214"
                />
                <path
                  d="M56 116 C50 132 50 146 56 157"
                  fill="none"
                  stroke="#D9A441"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <path
                  d="M144 116 C150 132 150 146 144 157"
                  fill="none"
                  stroke="#D9A441"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </g>
            )}

            {/* Tail Feathers */}
            <path d="M88 152 L100 166 L112 152 Z" fill="#191A1D" />

            {/* Main Torso Silhouette */}
            <path
              d="M66 96 C66 72 80 58 100 58 C120 58 134 72 134 96 C134 129 121 156 100 156 C79 156 66 129 66 96 Z"
              fill="#25272B"
            />

            {/* Chest Plumage Panel */}
            <path
              d="M78 108 C78 100 88 96 100 96 C112 96 122 100 122 108 C122 132 113 150 100 150 C87 150 78 132 78 108 Z"
              fill="#F7F7F5"
            />
            {/* Minimalist Scholar Feather Chevrons */}
            <path
              d="M91 116 L100 121 L109 116 M88 126 L100 132 L112 126 M92 137 L100 142 L108 137"
              fill="none"
              stroke="#D8D8D4"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Folded Wings (Lv. 1 compact vs Lv. 2+ fuller layered wings) */}
            <motion.g
              style={{ transformOrigin: "67px 104px" }}
              animate={{
                rotate: mood === "energized" ? 5 : mood === "celebrating" ? 7 : 0,
              }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            >
              {stage === 1 ? (
                <path
                  d="M67 98 C59 109 59 128 69 144 C75 135 76 116 74 102 Z"
                  fill="#111214"
                />
              ) : (
                <g>
                  <path
                    d="M67 94 C54 106 53 134 67 152 C76 142 78 120 75 99 Z"
                    fill="#111214"
                  />
                  <path
                    d="M64 110 C59 122 60 135 67 145"
                    fill="none"
                    stroke={stage >= 4 ? "#D9A441" : "#3E4148"}
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </g>
              )}
            </motion.g>

            <motion.g
              style={{ transformOrigin: "133px 104px" }}
              animate={{
                rotate: mood === "energized" ? -5 : mood === "celebrating" ? -7 : 0,
              }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            >
              {stage === 1 ? (
                <path
                  d="M133 98 C141 109 141 128 131 144 C125 135 124 116 126 102 Z"
                  fill="#111214"
                />
              ) : (
                <g>
                  <path
                    d="M133 94 C146 106 147 134 133 152 C124 142 122 120 125 99 Z"
                    fill="#111214"
                  />
                  <path
                    d="M136 110 C141 122 140 135 133 145"
                    fill="none"
                    stroke={stage >= 4 ? "#D9A441" : "#3E4148"}
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </g>
              )}
            </motion.g>

            {/* Perched Golden Talons */}
            <g stroke="#D9A441" strokeWidth="2.2" strokeLinecap="round">
              <path d="M87 154 L84 163 M91 154 L91 163" />
              <path d="M109 154 L109 163 M113 154 L116 163" />
            </g>

            {/* Head Group (subtle curious/celebrating tilt) */}
            <motion.g
              style={{ transformOrigin: "100px 84px" }}
              animate={{ rotate: prefersReduced ? 0 : headTilt }}
              transition={{ duration: 0.3, ease: [0.25, 1, 0.5, 1] }}
            >
              {/* Ear Tufts */}
              <path
                d={
                  stage === 1
                    ? "M75 68 L71 58 L84 63 Z"
                    : "M72 68 L65 51 L85 60 Z"
                }
                fill="#111214"
              />
              <path
                d={
                  stage === 1
                    ? "M125 68 L129 58 L116 63 Z"
                    : "M128 68 L135 51 L115 60 Z"
                }
                fill="#111214"
              />

              {/* Cranium */}
              <ellipse cx="100" cy="79" rx="30" ry="24" fill="#25272B" />

              {/* Facial Disc (ivory paired crescents) */}
              <circle cx="87" cy="81" r="14.5" fill="#F7F7F5" />
              <circle cx="113" cy="81" r="14.5" fill="#F7F7F5" />
              <rect x="87" y="69" width="26" height="22" fill="#F7F7F5" />
              <path d="M100 66 L95 75 L105 75 Z" fill="#25272B" />

              {/* Signature Athenia Golden Signal Dot Crest */}
              <circle cx="100" cy="63.5" r={stage >= 4 ? "3.6" : "3"} fill="#F5B91B" />

              {/* Lv. 4+ — Geometric Golden Laurel Crown */}
              {stage >= 4 && (
                <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                  {/* Left laurel arc */}
                  <path d="M74 56 C80 49 88 46 96 46" stroke="#D9A441" strokeWidth="1.6" />
                  <polygon points="78,52 84,48 82,55" fill="#F5B91B" />
                  <polygon points="86,47 93,44 90,51" fill="#F5B91B" />
                  {/* Right laurel arc */}
                  <path d="M126 56 C120 49 112 46 104 46" stroke="#D9A441" strokeWidth="1.6" />
                  <polygon points="122,52 116,48 118,55" fill="#F5B91B" />
                  <polygon points="114,47 107,44 110,51" fill="#F5B91B" />
                  {/* Crown central apex diamond */}
                  <polygon points="100,40 104,46 100,51 96,46" fill="#F5B91B" />
                </g>
              )}

              {/* Eyes by Mood */}
              {mood === "resting" ? (
                <g fill="none" stroke="#111214" strokeWidth="2.3" strokeLinecap="round">
                  <path d="M80 82 Q87 87 94 82" />
                  <path d="M106 82 Q113 87 120 82" />
                </g>
              ) : mood === "celebrating" ? (
                <g>
                  <path
                    d="M80 83 Q87 76 94 83"
                    fill="none"
                    stroke="#111214"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M106 83 Q113 76 120 83"
                    fill="none"
                    stroke="#111214"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <circle cx="76" cy="87" r="1.8" fill="#F5B91B" />
                  <circle cx="124" cy="87" r="1.8" fill="#F5B91B" />
                </g>
              ) : (
                <g>
                  {/* Left eye */}
                  <circle
                    cx="87"
                    cy="81"
                    r={mood === "curious" ? "6.2" : "5.6"}
                    fill="#111214"
                  />
                  <circle
                    cx="87"
                    cy="81"
                    r={mood === "energized" ? "4.1" : "3.6"}
                    fill="none"
                    stroke="#F5B91B"
                    strokeWidth={mood === "energized" ? "1.6" : "1.2"}
                  />
                  <circle cx="88.8" cy="79.2" r="1.4" fill="#FFFFFF" />
                  {mood === "energized" && <circle cx="85" cy="83" r="0.8" fill="#FFF8E6" />}

                  {/* Right eye */}
                  <circle cx="113" cy="81" r="5.6" fill="#111214" />
                  <circle
                    cx="113"
                    cy="81"
                    r={mood === "energized" ? "4.1" : "3.6"}
                    fill="none"
                    stroke="#F5B91B"
                    strokeWidth={mood === "energized" ? "1.6" : "1.2"}
                  />
                  <circle cx="114.8" cy="79.2" r="1.4" fill="#FFFFFF" />
                  {mood === "energized" && <circle cx="111" cy="83" r="0.8" fill="#FFF8E6" />}

                  {/* Subtle brow geometry for focused / curious */}
                  {mood === "focused" && (
                    <g stroke="#25272B" strokeWidth="1.6" strokeLinecap="round">
                      <line x1="80" y1="73.5" x2="94" y2="75" />
                      <line x1="120" y1="73.5" x2="106" y2="75" />
                    </g>
                  )}
                  {mood === "curious" && (
                    <path
                      d="M80 73 Q87 70 93 73"
                      fill="none"
                      stroke="#25272B"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  )}
                </g>
              )}

              {/* Lv. 3+ — Precision Golden Scholar Spectacles */}
              {stage >= 3 && (
                <g>
                  <circle
                    cx="87"
                    cy="81"
                    r="11.2"
                    fill="#FFF8E6"
                    fillOpacity="0.18"
                    stroke="#D9A441"
                    strokeWidth="1.8"
                  />
                  <circle
                    cx="113"
                    cy="81"
                    r="11.2"
                    fill="#FFF8E6"
                    fillOpacity="0.18"
                    stroke="#D9A441"
                    strokeWidth="1.8"
                  />
                  <path d="M98.2 81 Q100 79.2 101.8 81" fill="none" stroke="#F5B91B" strokeWidth="1.8" />
                  <line x1="71" y1="79" x2="75.8" y2="80" stroke="#D9A441" strokeWidth="1.5" strokeLinecap="round" />
                  <line x1="124.2" y1="80" x2="129" y2="79" stroke="#D9A441" strokeWidth="1.5" strokeLinecap="round" />
                </g>
              )}

              {/* Geometric Golden Beak */}
              <polygon points="100,84 104.5,90 100,96 95.5,90" fill="#F5B91B" />
              <polygon points="100,90 104.5,90 100,96" fill="#D9A441" />
            </motion.g>
          </g>
        </motion.g>

        {/* Lv. 2+ — Parchment Scroll Emblem tucked at the base */}
        {stage >= 2 && (
          <g transform="translate(124 147)">
            <rect
              x="0"
              y="3"
              width="34"
              height="14"
              rx="4"
              fill="#FFFFFF"
              stroke="#25272B"
              strokeWidth="1.5"
            />
            <ellipse cx="3" cy="10" rx="2.6" ry="7" fill="#F7F7F5" stroke="#25272B" strokeWidth="1.4" />
            <ellipse cx="31" cy="10" rx="2.6" ry="7" fill="#F7F7F5" stroke="#25272B" strokeWidth="1.4" />
            <line x1="10" y1="8" x2="24" y2="8" stroke="#E5E5E2" strokeWidth="1.3" strokeLinecap="round" />
            <line x1="10" y1="12" x2="21" y2="12" stroke="#E5E5E2" strokeWidth="1.3" strokeLinecap="round" />
            {/* Wax seal */}
            <circle cx="17" cy="10" r="3.4" fill="#F5B91B" stroke="#111214" strokeWidth="1" />
          </g>
        )}
      </motion.svg>
    </div>
  );
}
