"use client";

import { useEffect, useId, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { CompanionEmotion } from "@/lib/companion/companion-config";
import { clamp, cn } from "@/lib/utils";

export interface CompanionCharacterProps {
  emotion: CompanionEmotion;
  level?: number;
  size?: "xs" | "sm" | "md" | "lg";
  animated?: boolean;
  reactionNonce?: number;
  className?: string;
}

const SIZE_MAP: Record<NonNullable<CompanionCharacterProps["size"]>, string> = {
  xs: "size-14",
  sm: "size-[70px]",
  md: "size-24",
  lg: "size-44",
};

const SPARKLES = [
  { x: 22, y: 34, delay: 0, color: "#F5B91B" },
  { x: 138, y: 28, delay: 0.14, color: "#F5B91B" },
  { x: 14, y: 74, delay: 0.28, color: "#27866B" },
  { x: 146, y: 70, delay: 0.2, color: "#D9A441" },
  { x: 80, y: 10, delay: 0.08, color: "#F5B91B" },
];

/**
 * Athena — Original Athenia Intelligent Owl Mascot.
 * Warm brown feathers, soft cream belly, large glossy eyes with natural blinking,
 * animated crying teardrop (sad), joyful sparkles (celebrating), determined encouraging brows,
 * peaceful sleeping Zzz, articulated wings, and 5 evolution tiers.
 */
export function CompanionCharacter({
  emotion,
  level = 1,
  size = "md",
  animated = true,
  reactionNonce = 0,
  className,
}: CompanionCharacterProps) {
  const uid = useId();
  const prefersReduced = useReducedMotion();
  const canAnimate = animated && !prefersReduced;
  const stage = clamp(Math.round(level), 1, 5);

  const [blinking, setBlinking] = useState(false);
  useEffect(() => {
    if (!canAnimate || emotion === "sleeping" || emotion === "celebrating" || emotion === "happy") {
      return;
    }
    let timeoutId = 0;
    const interval = window.setInterval(() => {
      setBlinking(true);
      timeoutId = window.setTimeout(() => setBlinking(false), 150);
    }, 3700);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeoutId);
    };
  }, [canAnimate, emotion]);

  const isCelebrating = emotion === "celebrating" || emotion === "level_up";
  const isHappy = emotion === "happy";
  const isSad = emotion === "sad";
  const isThinking = emotion === "thinking";
  const isSleeping = emotion === "sleeping";
  const isEncouraging = emotion === "encouraging";

  const bodyAnimate = !canAnimate
    ? undefined
    : isCelebrating
      ? { y: [0, -9, 0, -5, 0], scale: [1, 1.05, 0.97, 1.03, 1] }
      : isHappy
        ? { y: [0, -5.5, 0] }
        : isSleeping
          ? { y: [0, 1.8, 0], scaleY: [1, 0.98, 1] }
          : isSad
            ? { y: [0, 2, 0], rotate: [0, -1.5, 1.5, 0] }
            : { y: [0, -3, 0] };

  const bodyTransition = !canAnimate
    ? undefined
    : isCelebrating
      ? { duration: 1.0, repeat: Infinity, ease: "easeInOut" as const }
      : isHappy
        ? { duration: 1.25, repeat: Infinity, ease: "easeInOut" as const }
        : isSleeping
          ? { duration: 4.2, repeat: Infinity, ease: "easeInOut" as const }
          : isSad
            ? { duration: 2.2, repeat: Infinity, ease: "easeInOut" as const }
            : { duration: 3.2, repeat: Infinity, ease: "easeInOut" as const };

  const headRotate = isThinking ? -8 : isSad ? 5 : isEncouraging ? -4 : isCelebrating ? 3 : 0;
  const leftWingRotate = isCelebrating ? 38 : isHappy ? 22 : isEncouraging ? 26 : isSad ? -12 : 0;
  const rightWingRotate = isCelebrating ? -38 : isHappy ? -22 : isEncouraging ? -10 : isSad ? 12 : 0;

  const bodyGradId = `athena-body-${uid}`;
  const bellyGradId = `athena-belly-${uid}`;
  const auraGradId = `athena-aura-${uid}`;
  const goldGradId = `athena-gold-${uid}`;
  const mantleGradId = `athena-mantle-${uid}`;
  const luminaryGlowId = `athena-luminary-${uid}`;

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 select-none items-center justify-center",
        SIZE_MAP[size],
        className,
      )}
      role="img"
      aria-label={`Athena the owl, Level ${stage}, feeling ${emotion}`}
    >
      <motion.svg
        key={reactionNonce > 0 ? `r-${reactionNonce}` : "base"}
        viewBox="0 0 160 160"
        className="size-full overflow-visible"
        initial={reactionNonce > 0 && canAnimate ? { scale: 0.9 } : false}
        animate={{ scale: 1 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      >
        <defs>
          <linearGradient id={bodyGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#946237" />
            <stop offset="100%" stopColor="#6A4120" />
          </linearGradient>
          <linearGradient id={bellyGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFBF2" />
            <stop offset="100%" stopColor="#F3E5C8" />
          </linearGradient>
          <radialGradient id={auraGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F5B91B" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#F5B91B" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={goldGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFE17D" />
            <stop offset="50%" stopColor="#F5B91B" />
            <stop offset="100%" stopColor="#B88014" />
          </linearGradient>
          <linearGradient id={mantleGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#23262E" />
            <stop offset="100%" stopColor="#111216" />
          </linearGradient>
          <radialGradient id={luminaryGlowId} cx="50%" cy="46%" r="54%">
            <stop offset="0%" stopColor="#FFE484" stopOpacity="0.48" />
            <stop offset="55%" stopColor="#F5B91B" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#F5B91B" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ground soft shadow */}
        <ellipse
          cx="80"
          cy="145"
          rx={stage >= 5 ? "40" : "34"}
          ry="6"
          fill={stage >= 5 ? "#B88014" : "#111214"}
          opacity={stage >= 5 ? "0.22" : "0.11"}
        />

        {/* Stage 4 Gilded Savant warm scholarly halo */}
        {stage === 4 && emotion !== "level_up" && (
          <g>
            <circle cx="80" cy="80" r="62" fill={`url(#${auraGradId})`} opacity="0.7" />
            <circle
              cx="80"
              cy="80"
              r="58"
              fill="none"
              stroke={`url(#${goldGradId})`}
              strokeWidth="1.15"
              strokeDasharray="6 6"
              opacity="0.65"
            />
          </g>
        )}

        {/* Stage 5 Aegis Luminary or Level-Up — Dual Counter-Rotating Celestial Astrolabe */}
        {(stage >= 5 || emotion === "level_up") && (
          <g>
            {/* Soft golden celestial radiance */}
            <motion.circle
              cx="80"
              cy="80"
              r="75"
              fill={`url(#${luminaryGlowId})`}
              animate={canAnimate ? { scale: [0.96, 1.04, 0.96], opacity: [0.8, 1, 0.8] } : undefined}
              transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
              style={{ transformOrigin: "80px 80px" }}
            />

            {/* Subtle 8-point celestial sunburst rays behind head */}
            <g stroke="#F5B91B" strokeOpacity="0.28" strokeWidth="1" strokeLinecap="round">
              <line x1="80" y1="6" x2="80" y2="20" />
              <line x1="80" y1="140" x2="80" y2="152" />
              <line x1="6" y1="80" x2="20" y2="80" />
              <line x1="140" y1="80" x2="154" y2="80" />
              <line x1="28" y1="28" x2="37" y2="37" />
              <line x1="132" y1="28" x2="123" y2="37" />
              <line x1="28" y1="132" x2="37" y2="123" />
              <line x1="132" y1="132" x2="123" y2="123" />
            </g>

            {/* Outer Astrolabe Ring (Clockwise) */}
            <motion.g
              style={{ transformOrigin: "80px 80px" }}
              animate={canAnimate ? { rotate: 360 } : undefined}
              transition={{ duration: 46, repeat: Infinity, ease: "linear" }}
            >
              <circle
                cx="80"
                cy="80"
                r="71"
                fill="none"
                stroke={`url(#${goldGradId})`}
                strokeWidth="1.4"
                strokeDasharray="10 5 2 5"
                opacity="0.92"
              />
              {/* 4 Cardinal Orbital Star Nodes */}
              <circle cx="80" cy="9" r="3.4" fill="#FFE17D" stroke="#B88014" strokeWidth="1" />
              <circle cx="151" cy="80" r="2.6" fill="#F5B91B" />
              <circle cx="80" cy="151" r="2.6" fill="#F5B91B" />
              <circle cx="9" cy="80" r="2.6" fill="#F5B91B" />
            </motion.g>

            {/* Inner Geometric Meridian Ring (Counter-Clockwise) */}
            <motion.g
              style={{ transformOrigin: "80px 80px" }}
              animate={canAnimate ? { rotate: -360 } : undefined}
              transition={{ duration: 32, repeat: Infinity, ease: "linear" }}
            >
              <circle
                cx="80"
                cy="80"
                r="61"
                fill="none"
                stroke="#D9A441"
                strokeWidth="1.05"
                strokeDasharray="3 5"
                opacity="0.78"
              />
              <polygon points="123,37 126,40 123,43 120,40" fill="#FFE17D" />
              <polygon points="37,120 40,123 37,126 34,123" fill="#FFE17D" />
            </motion.g>

            {/* Shimmering floating Luminary starlight motes */}
            {[
              { x: 24, y: 42, delay: 0 },
              { x: 136, y: 38, delay: 0.7 },
              { x: 20, y: 112, delay: 1.4 },
              { x: 140, y: 110, delay: 2.1 },
            ].map((star, idx) => (
              <motion.path
                key={idx}
                d={`M${star.x} ${star.y - 4.5} L${star.x + 1.3} ${star.y - 1.3} L${star.x + 4.5} ${star.y} L${star.x + 1.3} ${star.y + 1.3} L${star.x} ${star.y + 4.5} L${star.x - 1.3} ${star.y + 1.3} L${star.x - 4.5} ${star.y} L${star.x - 1.3} ${star.y - 1.3} Z`}
                fill="#FFE17D"
                animate={
                  canAnimate
                    ? { opacity: [0.3, 1, 0.3], scale: [0.8, 1.25, 0.8] }
                    : { opacity: 0.85 }
                }
                transition={{ duration: 2.6, delay: star.delay, repeat: Infinity, ease: "easeInOut" }}
                style={{ transformOrigin: `${star.x}px ${star.y}px` }}
              />
            ))}
          </g>
        )}

        {/* Celebration & Level-Up four-point sparkles */}
        {isCelebrating &&
          SPARKLES.map((s, idx) => (
            <motion.g
              key={idx}
              initial={canAnimate ? { opacity: 0, scale: 0.4, y: 6 } : { opacity: 0.95 }}
              animate={
                canAnimate
                  ? { opacity: [0, 1, 0], scale: [0.5, 1.25, 0.5], y: [4, -10, -16] }
                  : { opacity: 0.95 }
              }
              transition={{
                duration: 1.3,
                delay: s.delay,
                repeat: Infinity,
                ease: "easeOut",
              }}
            >
              <path
                d={`M${s.x} ${s.y - 6} L${s.x + 1.8} ${s.y - 1.8} L${s.x + 6} ${s.y} L${s.x + 1.8} ${s.y + 1.8} L${s.x} ${s.y + 6} L${s.x - 1.8} ${s.y + 1.8} L${s.x - 6} ${s.y} L${s.x - 1.8} ${s.y - 1.8} Z`}
                fill={s.color}
              />
            </motion.g>
          ))}

        {/* Sleeping floating Zzz */}
        {isSleeping && (
          <g fill="#737780" fontFamily="var(--font-mono, monospace)" fontWeight="700">
            <motion.text
              x="118"
              y="44"
              fontSize="13"
              animate={canAnimate ? { opacity: [0, 0.95, 0], y: [46, 30, 20] } : { opacity: 0.85 }}
              transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
            >
              Z
            </motion.text>
            <motion.text
              x="130"
              y="32"
              fontSize="10"
              animate={canAnimate ? { opacity: [0, 0.8, 0], y: [36, 22, 12] } : { opacity: 0.65 }}
              transition={{ duration: 2.5, delay: 0.85, repeat: Infinity, ease: "easeInOut" }}
            >
              z
            </motion.text>
          </g>
        )}

        {/* Animated Owl Body */}
        <motion.g animate={bodyAnimate} transition={bodyTransition}>
          {/* Cute Rounded Orange Feet */}
          <g fill="#EA8C34">
            <ellipse cx="66" cy="137" rx="9" ry="4.5" />
            <ellipse cx="94" cy="137" rx="9" ry="4.5" />
          </g>

          {/* Left Wing */}
          <motion.g
            style={{ transformOrigin: "44px 86px" }}
            animate={{ rotate: canAnimate ? leftWingRotate : 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 16 }}
          >
            <path d="M46 74 C28 84 26 112 42 125 C50 118 53 97 50 78 Z" fill="#59351A" />
            <path
              d="M41 88 C35 99 36 110 42 117"
              fill="none"
              stroke={stage >= 4 ? "#D9A441" : "#7D4F2B"}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </motion.g>

          {/* Right Wing */}
          <motion.g
            style={{ transformOrigin: "116px 86px" }}
            animate={{ rotate: canAnimate ? rightWingRotate : 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 16 }}
          >
            <path d="M114 74 C132 84 134 112 118 125 C110 118 107 97 110 78 Z" fill="#59351A" />
            <path
              d="M119 88 C125 99 124 110 118 117"
              fill="none"
              stroke={stage >= 4 ? "#D9A441" : "#7D4F2B"}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </motion.g>

          {/* Rounded Owl Torso */}
          <ellipse cx="80" cy="92" rx="39" ry="44" fill={`url(#${bodyGradId})`} />

          {/* Soft Cream Belly */}
          <ellipse cx="80" cy="103" rx="26" ry="29" fill={`url(#${bellyGradId})`} />

          {/* Feather Scallops on Cream Belly */}
          <g fill="none" stroke="#E0CAA3" strokeWidth="1.8" strokeLinecap="round">
            <path d="M68 97 Q72 101 76 97" />
            <path d="M84 97 Q88 101 92 97" />
            <path d="M74 107 Q80 112 86 107" />
            <path d="M67 116 Q72 120 77 116" />
            <path d="M83 116 Q88 120 93 116" />
          </g>

          {/* Stage 4+ Gilded Savant & Aegis Luminary — Royal Scholar Mantle & Gold Clasp */}
          {stage >= 4 && (
            <g>
              {/* Draped obsidian academic shoulder mantle */}
              <path
                d="M44 79 C55 91 68 96 80 96 C92 96 105 91 116 79 C119 88 117 98 111 104 C101 98 91 96 80 96 C69 96 59 98 49 104 C43 98 41 88 44 79 Z"
                fill={`url(#${mantleGradId})`}
                stroke={`url(#${goldGradId})`}
                strokeWidth={stage >= 5 ? "1.9" : "1.5"}
                strokeLinejoin="round"
              />
              {/* Inner golden embroidery trim */}
              <path
                d="M49 86 C60 94 70 98 80 98 C90 98 100 94 111 86"
                fill="none"
                stroke="#FFE17D"
                strokeWidth="0.9"
                strokeDasharray="2.5 2.5"
                opacity="0.85"
              />
              {/* Central Athenia Gold Brooch Clasp */}
              <circle
                cx="80"
                cy="95.5"
                r={stage >= 5 ? "5.2" : "4.4"}
                fill="#111214"
                stroke={`url(#${goldGradId})`}
                strokeWidth="1.6"
              />
              <polygon
                points="80,92 83,95.5 80,99 77,95.5"
                fill={stage >= 5 ? "#FFE17D" : "#F5B91B"}
              />
            </g>
          )}

          {/* Head & Expressive Face Group */}
          <motion.g
            style={{ transformOrigin: "80px 64px" }}
            animate={{ rotate: canAnimate ? headRotate : 0 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Ear Tufts */}
            <path d="M46 52 L38 29 L62 42 Z" fill="#59351A" />
            <path d="M114 52 L122 29 L98 42 Z" fill="#59351A" />
            <path d="M49 48 L44 35 L58 43 Z" fill="#946237" />
            <path d="M111 48 L116 35 L102 43 Z" fill="#946237" />

            {/* Head Crown */}
            <ellipse cx="80" cy="60" rx="37" ry="28" fill={`url(#${bodyGradId})`} />

            {/* Signature Athenia Gold Forehead Dot */}
            <circle cx="80" cy="40.5" r={stage >= 4 ? "3.2" : "2.5"} fill="#F5B91B" />

            {/* Stage 4+ Sculpted Golden Laurel Crown & Stage 5 Luminary Diadem Crest */}
            {stage >= 4 && (
              <g>
                {/* Symmetrical Golden Laurel Branches */}
                <path
                  d="M50 38 C58 29 68 25 77 25"
                  fill="none"
                  stroke={`url(#${goldGradId})`}
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path
                  d="M110 38 C102 29 92 25 83 25"
                  fill="none"
                  stroke={`url(#${goldGradId})`}
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                {/* Left Laurel Leaves */}
                <ellipse cx="56" cy="31" rx="4.2" ry="2" transform="rotate(-32 56 31)" fill={`url(#${goldGradId})`} />
                <ellipse cx="64" cy="26.5" rx="4.2" ry="2" transform="rotate(-18 64 26.5)" fill={`url(#${goldGradId})`} />
                <ellipse cx="72" cy="24.5" rx="3.8" ry="1.8" transform="rotate(-8 72 24.5)" fill="#FFE17D" />
                {/* Right Laurel Leaves */}
                <ellipse cx="104" cy="31" rx="4.2" ry="2" transform="rotate(32 104 31)" fill={`url(#${goldGradId})`} />
                <ellipse cx="96" cy="26.5" rx="4.2" ry="2" transform="rotate(18 96 26.5)" fill={`url(#${goldGradId})`} />
                <ellipse cx="88" cy="24.5" rx="3.8" ry="1.8" transform="rotate(8 88 24.5)" fill="#FFE17D" />

                {/* Stage 5 Aegis Luminary Radiant Crown Arch */}
                {stage >= 5 && (
                  <g>
                    <path
                      d="M66 23 L72 13 L80 19 L88 13 L94 23"
                      fill="none"
                      stroke={`url(#${goldGradId})`}
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <circle cx="72" cy="12.5" r="2" fill="#FFE17D" />
                    <circle cx="88" cy="12.5" r="2" fill="#FFE17D" />
                  </g>
                )}

                {/* Central Faceted Star-Diamond Crest */}
                <polygon
                  points={stage >= 5 ? "80,10 85.5,19 80,27 74.5,19" : "80,16 84.5,23 80,30 75.5,23"}
                  fill={`url(#${goldGradId})`}
                  stroke="#FFF7D6"
                  strokeWidth="0.9"
                />
                <polygon
                  points={stage >= 5 ? "80,13 83,19 80,24 77,19" : "80,18.5 82.2,23 80,27 77.8,23"}
                  fill="#FFF7D6"
                  opacity="0.7"
                />
              </g>
            )}

            {/* Iconic Paired White Eye Discs with Dark Rim (inspired by reference) */}
            <circle cx="64" cy="62" r="17.5" fill="#FFFDF7" stroke="#2B1B0E" strokeWidth="2.4" />
            <circle cx="96" cy="62" r="17.5" fill="#FFFDF7" stroke="#2B1B0E" strokeWidth="2.4" />

            {/* Soft Rosy Cheeks when Happy / Celebrating / Encouraging */}
            {(isHappy || isCelebrating || isEncouraging) && (
              <g fill="#E98672" opacity="0.45">
                <ellipse cx="47" cy="73" rx="5.2" ry="3" />
                <ellipse cx="113" cy="73" rx="5.2" ry="3" />
              </g>
            )}

            {/* Eyes by Emotional State */}
            {isSleeping ? (
              <g fill="none" stroke="#23160C" strokeWidth="2.8" strokeLinecap="round">
                <path d="M55 63 Q64 69 73 63" />
                <path d="M87 63 Q96 69 105 63" />
              </g>
            ) : isHappy ? (
              <g fill="none" stroke="#23160C" strokeWidth="3" strokeLinecap="round">
                <path d="M55 64 Q64 53 73 64" />
                <path d="M87 64 Q96 53 105 64" />
              </g>
            ) : blinking ? (
              <g fill="none" stroke="#23160C" strokeWidth="2.6" strokeLinecap="round">
                <line x1="56" y1="62" x2="72" y2="62" />
                <line x1="88" y1="62" x2="104" y2="62" />
              </g>
            ) : (
              <g>
                {/* Left Large Glossy Eye */}
                <circle
                  cx={isThinking ? 65.5 : 64}
                  cy={isThinking ? 59.5 : 62}
                  r={isCelebrating ? 10.5 : 9.8}
                  fill="#18120D"
                />
                <circle
                  cx={isThinking ? 68 : 67.2}
                  cy={isThinking ? 56.5 : 58.2}
                  r={isCelebrating ? 3.5 : 3}
                  fill="#FFFFFF"
                />
                <circle cx="60.5" cy="66" r="1.4" fill="#FFFFFF" opacity="0.85" />
                {isCelebrating && <circle cx="68" cy="65.5" r="1.3" fill="#F5B91B" />}

                {/* Right Large Glossy Eye */}
                <circle
                  cx={isThinking ? 97.5 : 96}
                  cy={isThinking ? 59.5 : 62}
                  r={isCelebrating ? 10.5 : 9.8}
                  fill="#18120D"
                />
                <circle
                  cx={isThinking ? 100 : 99.2}
                  cy={isThinking ? 56.5 : 58.2}
                  r={isCelebrating ? 3.5 : 3}
                  fill="#FFFFFF"
                />
                <circle cx="92.5" cy="66" r="1.4" fill="#FFFFFF" opacity="0.85" />
                {isCelebrating && <circle cx="100" cy="65.5" r="1.3" fill="#F5B91B" />}

                {/* SAD: Worried eyebrows + shimmering animated crying teardrop! */}
                {isSad && (
                  <g>
                    <path
                      d="M49 52 Q59 46 72 48"
                      fill="none"
                      stroke="#3E2511"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                    <path
                      d="M111 52 Q101 46 88 48"
                      fill="none"
                      stroke="#3E2511"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                    {/* Animated falling teardrop on left cheek */}
                    <motion.path
                      d="M50 72 C50 72 45 80 45 83.5 C45 86.2 47.2 88.2 50 88.2 C52.8 88.2 55 86.2 55 83.5 C55 80 50 72 50 72 Z"
                      fill="#6CC4E8"
                      stroke="#3B9CC4"
                      strokeWidth="1"
                      animate={
                        canAnimate
                          ? { y: [0, 9, 14], opacity: [0.95, 1, 0] }
                          : { y: 3, opacity: 0.95 }
                      }
                      transition={{ duration: 1.5, repeat: Infinity, ease: "easeIn" }}
                    />
                    {/* Second subtle glisten on right eye */}
                    <motion.circle
                      cx="109"
                      cy="74"
                      r="2.4"
                      fill="#6CC4E8"
                      animate={
                        canAnimate
                          ? { y: [0, 7, 11], opacity: [0, 0.9, 0] }
                          : { opacity: 0.85 }
                      }
                      transition={{ duration: 1.5, delay: 0.65, repeat: Infinity, ease: "easeIn" }}
                    />
                  </g>
                )}

                {/* ENCOURAGING: Determined cute slanted brows (inspired by photo) */}
                {isEncouraging && (
                  <g stroke="#3E2511" strokeWidth="2.8" strokeLinecap="round">
                    <line x1="51" y1="48" x2="73" y2="53" />
                    <line x1="109" y1="48" x2="87" y2="53" />
                  </g>
                )}

                {/* THINKING: Raised curious eyebrow */}
                {isThinking && (
                  <path
                    d="M86 45 Q96 41 106 46"
                    fill="none"
                    stroke="#3E2511"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                )}
              </g>
            )}

            {/* Level 3+ Refined Golden Scholar Spectacles */}
            {stage >= 3 && (
              <g>
                <circle cx="64" cy="62" r="18.2" fill="none" stroke="#D9A441" strokeWidth="2" />
                <circle cx="96" cy="62" r="18.2" fill="none" stroke="#D9A441" strokeWidth="2" />
                <path d="M81.5 61 Q80 59.5 78.5 61" fill="none" stroke="#F5B91B" strokeWidth="2" />
              </g>
            )}

            {/* Cute Triangular Warm Orange/Gold Beak */}
            <polygon points="80,69 86,77 80,82 74,77" fill="#F5A623" />
            <polygon points="80,76 86,77 80,82" fill="#D98218" />
          </motion.g>

          {/* Level 2+ Small Scholarly Book Accent (Gilded & Luminous on Lv. 4-5) */}
          {stage >= 2 && (
            <g transform="translate(99 118)">
              <rect
                x="0"
                y="0"
                width="22"
                height="15"
                rx="3"
                fill="#111214"
                stroke={stage >= 4 ? `url(#${goldGradId})` : "#D9A441"}
                strokeWidth={stage >= 5 ? "1.8" : "1.2"}
              />
              <line x1="5" y1="5" x2="17" y2="5" stroke="#FFE17D" strokeWidth="1.3" strokeLinecap="round" />
              <line x1="5" y1="9" x2="14" y2="9" stroke="#FFFFFF" strokeOpacity="0.68" strokeWidth="1.1" strokeLinecap="round" />
              {stage >= 5 && <circle cx="18.5" cy="11.5" r="1.6" fill="#F5B91B" />}
            </g>
          )}
        </motion.g>
      </motion.svg>
    </div>
  );
}
