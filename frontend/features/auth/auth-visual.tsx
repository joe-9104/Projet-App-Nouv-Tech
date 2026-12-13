"use client";

import { motion, useReducedMotion } from "motion/react";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Architectural looping academic visuals for the dark auth panel:
 * - "login": Course PDF -> Highlighted source passage -> Golden verification bridge -> Grounded AI Answer
 * - "register": adaptive mastery blueprint (PDFs -> calibration compass -> rising study trajectory)
 */
export function AuthKnowledgeVisual({ variant = "login" }: { variant?: "login" | "register" }) {
  const reduced = useReducedMotion();

  if (variant === "register") {
    return (
      <div className="relative mx-auto mb-8 w-full max-w-[560px]" aria-hidden="true">
        {/* Subtle warm ambient glow */}
        <div className="pointer-events-none absolute inset-x-4 top-0 bottom-2 rounded-full bg-[radial-gradient(ellipse_at_center,rgb(245_185_27/0.14),transparent_68%)] blur-2xl" />

        <svg
          viewBox="24 14 364 190"
          fill="none"
          className="relative h-auto w-full overflow-visible"
        >
          <defs>
            <linearGradient id="regCard" x1="40" y1="54" x2="132" y2="176" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1D2027" />
              <stop offset="100%" stopColor="#14161B" />
            </linearGradient>
            <linearGradient id="regBeam" x1="128" y1="114" x2="352" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F5B91B" stopOpacity="0.18" />
              <stop offset="50%" stopColor="#F5B91B" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#D9A441" stopOpacity="0.25" />
            </linearGradient>
            <linearGradient id="regScan" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#F5B91B" stopOpacity="0" />
              <stop offset="50%" stopColor="#F5B91B" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#F5B91B" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="compassGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(216 112) scale(46)">
              <stop offset="0%" stopColor="#F5B91B" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#F5B91B" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle architectural baseline & vertical guide ticks */}
          <line x1="34" y1="178" x2="378" y2="178" stroke="#FFFFFF" strokeOpacity="0.06" strokeDasharray="2 6" />
          <line x1="216" y1="24" x2="216" y2="192" stroke="#FFFFFF" strokeOpacity="0.045" strokeDasharray="2 6" />

          {/* LEFT: Layered Course PDF Stack */}
          <rect x="52" y="54" width="84" height="106" rx="9" fill="#15171C" stroke="#282C35" strokeWidth="1" />
          <rect x="44" y="62" width="84" height="106" rx="9" fill="#171920" stroke="#2D313B" strokeWidth="1" />
          <rect x="36" y="70" width="84" height="106" rx="9" fill="url(#regCard)" stroke="#383D49" strokeWidth="1.15" />

          <rect x="48" y="83" width="24" height="10" rx="3" fill="#F5B91B" fillOpacity="0.16" stroke="#F5B91B" strokeOpacity="0.45" strokeWidth="0.7" />
          <text x="52.5" y="90.5" fill="#F5B91B" fontSize="6.5" fontFamily="monospace" fontWeight="600">
            PDF
          </text>
          <rect x="92" y="86.5" width="16" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.18" />
          <line x1="48" y1="101" x2="108" y2="101" stroke="#2B2E37" strokeWidth="1" />

          <rect x="48" y="111" width="56" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.22" />
          <rect x="48" y="120" width="46" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.14" />
          <rect x="48" y="129" width="52" height="3" rx="1.5" fill="#F5B91B" fillOpacity="0.6" />
          <rect x="48" y="138" width="40" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.14" />
          <rect x="48" y="147" width="48" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.1" />

          <motion.rect
            x="40"
            y="104"
            width="76"
            height="1.6"
            rx="0.8"
            fill="url(#regScan)"
            animate={reduced ? { y: 129, opacity: 0.7 } : { y: [104, 158, 104], opacity: [0.25, 0.9, 0.25] }}
            transition={{ duration: 6.2, repeat: Infinity, ease: "easeInOut" }}
          />

          {/* CENTER: Adaptive Calibration Compass */}
          <circle cx="216" cy="112" r="46" fill="url(#compassGlow)" />

          <motion.g
            style={{ transformOrigin: "216px 112px" }}
            animate={reduced ? { rotate: 0 } : { rotate: 360 }}
            transition={{ duration: 72, repeat: Infinity, ease: "linear" }}
          >
            <circle cx="216" cy="112" r="42" stroke="#FFFFFF" strokeOpacity="0.1" strokeWidth="1" strokeDasharray="3 6" />
            <circle cx="216" cy="70" r="2.2" fill="#F5B91B" fillOpacity="0.8" />
            <circle cx="258" cy="112" r="1.8" fill="#FFFFFF" fillOpacity="0.3" />
          </motion.g>

          <motion.circle
            cx="216"
            cy="112"
            r="30"
            stroke="#F5B91B"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeDasharray="124 64"
            initial={{ strokeOpacity: 0.55 }}
            animate={
              reduced
                ? { strokeOpacity: 0.65 }
                : { strokeOpacity: [0.35, 0.85, 0.35], rotate: [0, 20, 0] }
            }
            transition={{ duration: 6.8, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "216px 112px" }}
          />
          <circle cx="216" cy="112" r="19" fill="#16181E" stroke="#343844" strokeWidth="1.15" />

          <path d="M 216 101 L 224.5 120 L 207.5 120 Z" stroke="#F5B91B" strokeWidth="1.4" strokeLinejoin="round" fill="#F5B91B" fillOpacity="0.12" />
          <circle cx="216" cy="115" r="2.2" fill="#F5B91B" />

          {/* RIGHT: Ascending Mastery Trajectory */}
          <rect x="294" y="138" width="16" height="36" rx="4" fill="#1A1D24" stroke="#2F333E" strokeWidth="1" />
          <rect x="320" y="112" width="16" height="62" rx="4" fill="#1D2028" stroke="#3B3F4C" strokeWidth="1" />
          <motion.rect
            x="346"
            y="78"
            width="16"
            height="96"
            rx="4"
            fill="#F5B91B"
            stroke="#F5B91B"
            strokeWidth="1"
            initial={{ fillOpacity: 0.16, strokeOpacity: 0.5 }}
            animate={
              reduced
                ? { fillOpacity: 0.2, strokeOpacity: 0.6 }
                : { fillOpacity: [0.12, 0.28, 0.12], strokeOpacity: [0.35, 0.8, 0.35] }
            }
            transition={{ duration: 5.6, repeat: Infinity, ease: "easeInOut" }}
          />

          <path d="M 120 124 C 148 124, 152 112, 174 112" stroke="#323642" strokeWidth="1.2" />
          <path d="M 258 112 C 282 112, 308 82, 354 58" stroke="#323642" strokeWidth="1.2" />

          <motion.path
            d="M 120 124 C 148 124, 152 112, 174 112 M 258 112 C 282 112, 308 82, 354 58"
            stroke="url(#regBeam)"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeDasharray="28 110"
            initial={{ strokeDashoffset: 0 }}
            animate={reduced ? { strokeDashoffset: 0 } : { strokeDashoffset: [138, 0] }}
            transition={{ duration: 4.8, repeat: Infinity, ease: "linear" }}
          />

          <circle cx="302" cy="100" r="4.5" fill="#16181E" stroke="#D9A441" strokeWidth="1.25" />
          <circle cx="302" cy="100" r="1.6" fill="#D9A441" />
          <circle cx="328" cy="79" r="4.5" fill="#16181E" stroke="#9A9DA4" strokeWidth="1.15" strokeDasharray="2.2 2" />

          <motion.circle
            cx="354"
            cy="58"
            r="13"
            stroke="#F5B91B"
            strokeWidth="1"
            animate={
              reduced
                ? { opacity: 0.3 }
                : { opacity: [0.16, 0.5, 0.16], scale: [0.95, 1.08, 0.95] }
            }
            transition={{ duration: 5.6, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "354px 58px" }}
          />
          <circle cx="354" cy="58" r="6.5" fill="#16181E" stroke="#F5B91B" strokeWidth="1.65" />
          <circle cx="354" cy="58" r="2.4" fill="#F5B91B" />

          <text x="334" y="38" fill="#F5B91B" fillOpacity="0.72" fontSize="9" fontFamily="monospace" letterSpacing="0.08em">
            PLAN
          </text>
          <text x="193" y="56" fill="#FFFFFF" fillOpacity="0.34" fontSize="8.5" fontFamily="monospace" letterSpacing="0.08em">
            CALIBRATE
          </text>
        </svg>
      </div>
    );
  }

  return (
    <div className="relative mx-auto mb-8 w-full max-w-[560px]" aria-hidden="true">
      {/* Subtle warm ambient glow behind the citation workspace */}
      <div className="pointer-events-none absolute inset-x-4 top-0 bottom-2 rounded-full bg-[radial-gradient(ellipse_at_center,rgb(245_185_27/0.15),transparent_68%)] blur-2xl" />

      <svg
        viewBox="24 14 364 190"
        fill="none"
        className="relative h-auto w-full overflow-visible"
      >
        <defs>
          <linearGradient id="loginPanel" x1="36" y1="30" x2="180" y2="186" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D2028" />
            <stop offset="100%" stopColor="#14161B" />
          </linearGradient>
          <linearGradient id="loginAnswer" x1="226" y1="38" x2="378" y2="178" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E2129" />
            <stop offset="100%" stopColor="#14161B" />
          </linearGradient>
          <linearGradient id="loginBeam" x1="162" y1="118" x2="246" y2="86" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5B91B" stopOpacity="0.15" />
            <stop offset="50%" stopColor="#F5B91B" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#D9A441" stopOpacity="0.25" />
          </linearGradient>
          <radialGradient id="bridgeGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(204 104) scale(38)">
            <stop offset="0%" stopColor="#F5B91B" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#F5B91B" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Architectural baseline & subtle coordinate ticks */}
        <line x1="32" y1="184" x2="380" y2="184" stroke="#FFFFFF" strokeOpacity="0.06" strokeDasharray="2 6" />
        <line x1="204" y1="22" x2="204" y2="192" stroke="#FFFFFF" strokeOpacity="0.045" strokeDasharray="2 6" />

        {/* 1. LEFT CARD: Source Course Document (Page 12) — Staggered entrance */}
        <motion.g
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.05, ease: EASE }}
        >
          <rect
            x="34"
            y="34"
            width="136"
            height="144"
            rx="11"
            fill="url(#loginPanel)"
            stroke="#323642"
            strokeWidth="1.15"
          />
          {/* Document top bar */}
          <rect x="46" y="47" width="38" height="11" rx="3.5" fill="#F5B91B" fillOpacity="0.14" stroke="#F5B91B" strokeOpacity="0.4" strokeWidth="0.7" />
          <text x="52" y="54.8" fill="#F5B91B" fontSize="6.5" fontFamily="monospace" fontWeight="600" letterSpacing="0.06em">
            PAGE 12
          </text>
          <circle cx="152" cy="52.5" r="2" fill="#FFFFFF" fillOpacity="0.18" />
          <circle cx="144" cy="52.5" r="2" fill="#FFFFFF" fillOpacity="0.12" />
          <line x1="46" y1="67" x2="158" y2="67" stroke="#282C35" strokeWidth="1" />

          {/* Upper lecture lines */}
          <rect x="46" y="76" width="84" height="3.5" rx="1.75" fill="#FFFFFF" fillOpacity="0.24" />
          <rect x="46" y="86" width="104" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.14" />
          <rect x="46" y="95" width="76" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.12" />

          {/* Highlighted source passage with gentle golden glow */}
          <motion.rect
            x="43"
            y="106"
            width="118"
            height="30"
            rx="6"
            fill="#F5B91B"
            stroke="#F5B91B"
            strokeWidth="0.9"
            initial={reduced ? { fillOpacity: 0.16, strokeOpacity: 0.55 } : { fillOpacity: 0, strokeOpacity: 0 }}
            animate={
              reduced
                ? { fillOpacity: 0.16, strokeOpacity: 0.55 }
                : { fillOpacity: [0.09, 0.24, 0.09], strokeOpacity: [0.3, 0.82, 0.3] }
            }
            transition={{ duration: 4.8, delay: 0.22, repeat: Infinity, ease: "easeInOut" }}
          />
          <rect x="51" y="114" width="96" height="3.5" rx="1.75" fill="#F5B91B" fillOpacity="0.92" />
          <rect x="51" y="122" width="82" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.58" />
          <rect x="51" y="129" width="54" height="2.6" rx="1.3" fill="#FFFFFF" fillOpacity="0.34" />

          {/* Lower lecture lines */}
          <rect x="46" y="147" width="98" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.15" />
          <rect x="46" y="156" width="68" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.1" />
          <rect x="46" y="165" width="44" height="2.8" rx="1.4" fill="#FFFFFF" fillOpacity="0.08" />

          {/* Source anchor dot on PDF edge */}
          <circle cx="161" cy="121" r="4" fill="#16181E" stroke="#F5B91B" strokeWidth="1.5" />
          <circle cx="161" cy="121" r="1.5" fill="#F5B91B" />
        </motion.g>

        {/* 2. CENTER: Progressive Golden Citation Verification Bridge */}
        <circle cx="204" cy="104" r="36" fill="url(#bridgeGlow)" />

        {/* Base connection line draws progressively on entrance */}
        <motion.path
          d="M 161 121 C 188 121, 186 88, 232 88"
          stroke="#4A4433"
          strokeWidth="1.4"
          initial={{ pathLength: 0, opacity: 0.3 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.65, delay: 0.28, ease: EASE }}
        />

        {/* Continuous travelling golden light pulse along bridge */}
        <motion.path
          d="M 161 121 C 188 121, 186 88, 232 88"
          stroke="url(#loginBeam)"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeDasharray="24 72"
          initial={{ strokeDashoffset: 0, opacity: reduced ? 0.85 : 0 }}
          animate={
            reduced
              ? { strokeDashoffset: 0, opacity: 0.85 }
              : { strokeDashoffset: [96, 0], opacity: 1 }
          }
          transition={{
            strokeDashoffset: { duration: 3.4, delay: 0.55, repeat: Infinity, ease: "linear" },
            opacity: { duration: 0.3, delay: 0.55 },
          }}
        />

        {/* Pulsing Athenia AI midpoint node */}
        <motion.g
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.38, delay: 0.42, ease: EASE }}
          style={{ transformOrigin: "196px 104px" }}
        >
          <motion.circle
            cx="196"
            cy="104"
            r="14"
            stroke="#F5B91B"
            strokeWidth="0.9"
            animate={
              reduced
                ? { opacity: 0.28 }
                : { opacity: [0.16, 0.55, 0.16], scale: [0.94, 1.12, 0.94] }
            }
            transition={{ duration: 4.4, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "196px 104px" }}
          />
          <circle cx="196" cy="104" r="8" fill="#16181E" stroke="#F5B91B" strokeWidth="1.4" />
          <path d="M 196 99.5 L 199.5 107 L 192.5 107 Z" fill="#F5B91B" />
        </motion.g>

        {/* 3. RIGHT CARD: Grounded AI Answer Card — Staggered entrance */}
        <motion.g
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.48, delay: 0.18, ease: EASE }}
        >
          <rect
            x="232"
            y="40"
            width="146"
            height="132"
            rx="11"
            fill="url(#loginAnswer)"
            stroke="#363A47"
            strokeWidth="1.15"
          />

          {/* Answer card header */}
          <circle cx="248" cy="57" r="6" fill="#F5B91B" fillOpacity="0.16" stroke="#F5B91B" strokeOpacity="0.6" strokeWidth="0.9" />
          <path d="M 248 53.6 L 250.6 59.4 L 245.4 59.4 Z" fill="#F5B91B" />
          <text x="260" y="59.5" fill="#FFFFFF" fillOpacity="0.86" fontSize="8" fontFamily="monospace" fontWeight="600" letterSpacing="0.06em">
            ATHENIA AI
          </text>
          <line x1="244" y1="71" x2="366" y2="71" stroke="#282C35" strokeWidth="1" />

          {/* Synthesized answer text + smooth p.12 citation badge reveal */}
          <rect x="244" y="84" width="76" height="3.5" rx="1.75" fill="#FFFFFF" fillOpacity="0.72" />
          <motion.g
            initial={{ opacity: 0, scale: 0.8 }}
            animate={
              reduced
                ? { opacity: 0.95, scale: 1 }
                : { opacity: [0.75, 1, 0.75], scale: 1 }
            }
            transition={{
              scale: { duration: 0.35, delay: 0.56, ease: EASE },
              opacity: { duration: 4.8, delay: 0.56, repeat: Infinity, ease: "easeInOut" },
            }}
            style={{ transformOrigin: "342px 85.75px" }}
          >
            <rect x="326" y="79.5" width="32" height="12.5" rx="4" fill="#F5B91B" fillOpacity="0.22" stroke="#F5B91B" strokeWidth="0.9" />
            <text x="333" y="88" fill="#F5B91B" fontSize="6.8" fontFamily="monospace" fontWeight="700">
              p.12
            </text>
          </motion.g>

          <rect x="244" y="98" width="114" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.34" />
          <rect x="244" y="107" width="102" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.26" />
          <rect x="244" y="116" width="84" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.2" />

          {/* Grounded confidence meter animates into place */}
          <rect x="244" y="136" width="122" height="24" rx="6" fill="#121419" stroke="#2A2E38" strokeWidth="0.9" />
          <circle cx="255" cy="148" r="2.6" fill="#34D399" />
          <text x="263" y="150.5" fill="#FFFFFF" fillOpacity="0.62" fontSize="6.8" fontFamily="monospace" letterSpacing="0.06em">
            GROUNDED
          </text>
          <text x="337" y="150.5" fill="#F5B91B" fontSize="7.2" fontFamily="monospace" fontWeight="700">
            98%
          </text>
          <rect x="252" y="155" width="106" height="2" rx="1" fill="#252932" />
          <motion.rect
            x="252"
            y="155"
            height="2"
            rx="1"
            fill="#F5B91B"
            initial={{ width: 0, opacity: 0.7 }}
            animate={{ width: 102, opacity: 0.95 }}
            transition={{ duration: 0.85, delay: 0.62, ease: EASE }}
          />

          {/* Target anchor dot on AI card edge */}
          <circle cx="232" cy="88" r="4" fill="#16181E" stroke="#F5B91B" strokeWidth="1.5" />
          <circle cx="232" cy="88" r="1.5" fill="#F5B91B" />
        </motion.g>
      </svg>
    </div>
  );
}
