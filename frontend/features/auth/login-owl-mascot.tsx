"use client";

import { useEffect, useId, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export type LoginOwlMood =
  | "idle"
  | "email"
  | "password"
  | "peek"
  | "submitting"
  | "success"
  | "error";

export interface LoginOwlMascotProps {
  mood: LoginOwlMood;
  /** Normalized 0..1 horizontal gaze position along the email field */
  lookRatio?: number;
  /** Incremented softly on email typing for subtle curious head micro-movement */
  typingPulse?: number;
  className?: string;
}

const SPRING_WING = {
  type: "spring" as const,
  stiffness: 320,
  damping: 22,
  mass: 0.78,
};

const SPRING_EYE = {
  type: "spring" as const,
  stiffness: 340,
  damping: 26,
};

const SPARKLES = [
  { x: 20, y: 36, delay: 0, color: "#F5B91B" },
  { x: 140, y: 32, delay: 0.12, color: "#F5B91B" },
  { x: 14, y: 78, delay: 0.24, color: "#D9A441" },
  { x: 146, y: 74, delay: 0.18, color: "#27866B" },
  { x: 80, y: 12, delay: 0.06, color: "#F5B91B" },
];

const MOOD_STATUS: Record<LoginOwlMood, string> = {
  idle: "Ready to study",
  email: "Listening…",
  password: "Not peeking",
  peek: "Just checking",
  submitting: "Verifying session…",
  success: "Welcome back!",
  error: "Let’s try that again",
};

/**
 * Interactive Login Athena Owl Mascot.
 * Reuses Athenia's warm-brown & cream owl character identity with spring-rigged
 * eyes, head tilt, and articulated wings that cover the eyes during password entry
 * and playfully peek when password visibility is toggled.
 */
export function LoginOwlMascot({
  mood,
  lookRatio = 0.5,
  typingPulse = 0,
  className,
}: LoginOwlMascotProps) {
  const uid = useId();
  const prefersReduced = useReducedMotion();
  const canAnimate = !prefersReduced;

  const [blinking, setBlinking] = useState(false);

  useEffect(() => {
    if (!canAnimate || mood === "password" || mood === "success") {
      return;
    }
    let timeoutId = 0;
    const interval = window.setInterval(() => {
      setBlinking(true);
      timeoutId = window.setTimeout(() => setBlinking(false), 145);
    }, 3600);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeoutId);
    };
  }, [canAnimate, mood]);

  const clampedRatio = Math.max(0, Math.min(1, lookRatio));
  const isEmail = mood === "email";
  const isPassword = mood === "password";
  const isPeek = mood === "peek";
  const isSubmitting = mood === "submitting";
  const isSuccess = mood === "success";
  const isError = mood === "error";

  // Eye pupil tracking: tracks email input horizontally & downward toward the form
  const pupilX = isEmail
    ? -4.4 + clampedRatio * 8.8
    : isPeek
      ? 1.5
      : isSubmitting
        ? 1.8
        : 0;
  const pupilY = isEmail ? 3.2 : isPeek ? 2.4 : isSubmitting ? -1.8 : 0.4;

  // Head subtle tilt & curious micro-nod on email typing
  const typingMicroTilt = isEmail && typingPulse > 0 ? (typingPulse % 2 === 0 ? 1.2 : -1.2) : 0;
  const headRotate = !canAnimate
    ? 0
    : isEmail
      ? -3.5 + clampedRatio * 7 + typingMicroTilt
      : isPassword
        ? 0
        : isPeek
          ? -5
          : isSubmitting
            ? -6
            : isError
              ? 4
              : isSuccess
                ? 2
                : 0;

  // Body breathing / floating / reaction motion
  const bodyAnimate = !canAnimate
    ? { y: 0, scale: 1 }
    : isSuccess
      ? { y: [0, -7, 0, -4, 0], scale: [1, 1.04, 0.98, 1.02, 1] }
      : isError
        ? { y: [0, -3, 1, 0], scale: [1, 1.02, 0.99, 1] }
        : isPassword
          ? { y: 1.5, scale: 1 }
          : { y: [0, -2.5, 0], scale: 1 };

  const bodyTransition = !canAnimate
    ? { duration: 0 }
    : isSuccess
      ? { duration: 0.9, repeat: Infinity, ease: "easeInOut" as const }
      : isError
        ? { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const }
        : isPassword
          ? { duration: 0.25, ease: "easeOut" as const }
          : { duration: 3.4, repeat: Infinity, ease: "easeInOut" as const };

  // Side resting wings (hide smoothly as foreground covering wings lift up)
  const leftSideWingRotate = !canAnimate
    ? 0
    : isSuccess
      ? 40
      : isEmail
        ? 8
        : isError
          ? 16
          : isSubmitting
            ? 10
            : 0;

  const rightSideWingRotate = !canAnimate
    ? 0
    : isSuccess
      ? -40
      : isEmail
        ? -8
        : isError
          ? -16
          : isSubmitting
            ? -10
            : 0;

  // Foreground eye-covering wings choreography:
  // - password: both wings spring up neatly over both eyes
  // - peek: right wing stays over right eye, left wing drops halfway so left eye peeks!
  // - other moods: tucked away cleanly down at the sides
  const leftCoverPose = isPassword
    ? { y: 0, x: 0, rotate: 0, opacity: 1 }
    : isPeek
      ? { y: 20, x: -7, rotate: -18, opacity: 0.95 }
      : { y: 46, x: -16, rotate: -34, opacity: 0 };

  const rightCoverPose =
    isPassword || isPeek
      ? { y: 0, x: 0, rotate: 0, opacity: 1 }
      : { y: 46, x: 16, rotate: 34, opacity: 0 };

  const bodyGradId = `login-owl-body-${uid}`;
  const bellyGradId = `login-owl-belly-${uid}`;
  const auraGradId = `login-owl-aura-${uid}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      data-testid="login-owl-mascot"
      data-owl-mood={mood}
      className={cn(
        "relative mx-auto flex flex-col items-center select-none",
        className,
      )}
    >
      {/* Subtle warm ivory & gold perch backdrop */}
      <div className="relative flex size-[112px] items-center justify-center rounded-full border border-line/80 bg-surface shadow-[0_10px_28px_-14px_rgba(17,18,20,0.16)] sm:size-[120px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-1.5 rounded-full bg-[radial-gradient(circle_at_50%_38%,rgb(245_185_27/0.14),transparent_72%)]"
        />

        <svg
          viewBox="0 0 160 156"
          className="relative size-[104px] overflow-visible sm:size-[112px]"
          role="img"
          aria-label={`Athena the owl mascot — ${MOOD_STATUS[mood]}`}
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
              <stop offset="0%" stopColor="#F5B91B" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#F5B91B" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Ground perch shadow */}
          <ellipse cx="80" cy="144" rx="34" ry="5.5" fill="#111214" opacity="0.1" />

          {/* Submitting / Success warm golden pulse halo */}
          {(isSubmitting || isSuccess) && (
            <motion.circle
              cx="80"
              cy="78"
              r="62"
              fill={`url(#${auraGradId})`}
              animate={canAnimate ? { scale: [0.95, 1.06, 0.95], opacity: [0.5, 0.95, 0.5] } : { opacity: 0.7 }}
              transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
              style={{ transformOrigin: "80px 78px" }}
            />
          )}

          {/* Success golden 4-point sparkles */}
          {isSuccess &&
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
                  duration: 1.25,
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

          {/* Main Animated Owl Body */}
          <motion.g animate={bodyAnimate} transition={bodyTransition}>
            {/* Rounded Orange Feet */}
            <g fill="#EA8C34">
              <ellipse cx="66" cy="136" rx="9" ry="4.5" />
              <ellipse cx="94" cy="136" rx="9" ry="4.5" />
            </g>

            {/* Side Resting Left Wing */}
            <motion.g
              style={{ transformOrigin: "44px 86px" }}
              animate={{
                rotate: leftSideWingRotate,
                opacity: isPassword || isPeek ? 0.25 : 1,
              }}
              transition={SPRING_WING}
            >
              <path d="M46 74 C28 84 26 112 42 125 C50 118 53 97 50 78 Z" fill="#59351A" />
              <path
                d="M41 88 C35 99 36 110 42 117"
                fill="none"
                stroke="#7D4F2B"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </motion.g>

            {/* Side Resting Right Wing */}
            <motion.g
              style={{ transformOrigin: "116px 86px" }}
              animate={{
                rotate: rightSideWingRotate,
                opacity: isPassword || isPeek ? 0.25 : 1,
              }}
              transition={SPRING_WING}
            >
              <path d="M114 74 C132 84 134 112 118 125 C110 118 107 97 110 78 Z" fill="#59351A" />
              <path
                d="M119 88 C125 99 124 110 118 117"
                fill="none"
                stroke="#7D4F2B"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </motion.g>

            {/* Rounded Owl Torso */}
            <ellipse cx="80" cy="92" rx="39" ry="43" fill={`url(#${bodyGradId})`} />

            {/* Soft Cream Belly */}
            <ellipse cx="80" cy="103" rx="26" ry="28" fill={`url(#${bellyGradId})`} />

            {/* Subtle Belly Feather Scallops */}
            <g fill="none" stroke="#E0CAA3" strokeWidth="1.8" strokeLinecap="round">
              <path d="M68 97 Q72 101 76 97" />
              <path d="M84 97 Q88 101 92 97" />
              <path d="M74 107 Q80 112 86 107" />
              <path d="M67 116 Q72 120 77 116" />
              <path d="M83 116 Q88 120 93 116" />
            </g>

            {/* Head & Expressive Face */}
            <motion.g
              style={{ transformOrigin: "80px 64px" }}
              animate={{ rotate: headRotate }}
              transition={{ type: "spring", stiffness: 240, damping: 20 }}
            >
              {/* Ear Tufts */}
              <path d="M46 52 L38 29 L62 42 Z" fill="#59351A" />
              <path d="M114 52 L122 29 L98 42 Z" fill="#59351A" />
              <path d="M49 48 L44 35 L58 43 Z" fill="#946237" />
              <path d="M111 48 L116 35 L102 43 Z" fill="#946237" />

              {/* Head Crown */}
              <ellipse cx="80" cy="60" rx="37" ry="28" fill={`url(#${bodyGradId})`} />

              {/* Athenia Gold Forehead Dot */}
              <motion.circle
                cx="80"
                cy="40.5"
                r="2.8"
                fill="#F5B91B"
                animate={
                  canAnimate && isSubmitting
                    ? { scale: [1, 1.45, 1], opacity: [0.75, 1, 0.75] }
                    : { scale: 1, opacity: 1 }
                }
                transition={{ duration: 0.9, repeat: isSubmitting ? Infinity : 0 }}
                style={{ transformOrigin: "80px 40.5px" }}
              />

              {/* Paired White Eye Discs with Dark Rim */}
              <circle cx="64" cy="62" r="17.5" fill="#FFFDF7" stroke="#2B1B0E" strokeWidth="2.4" />
              <circle cx="96" cy="62" r="17.5" fill="#FFFDF7" stroke="#2B1B0E" strokeWidth="2.4" />

              {/* Warm Rosy Cheeks on Success or Email Curiosity */}
              {(isSuccess || isPeek) && (
                <g fill="#E98672" opacity="0.45">
                  <ellipse cx="47" cy="73" rx="5" ry="2.8" />
                  <ellipse cx="113" cy="73" rx="5" ry="2.8" />
                </g>
              )}

              {/* Eyes */}
              {isSuccess ? (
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
                <motion.g
                  animate={{ x: canAnimate ? pupilX : 0, y: canAnimate ? pupilY : 0 }}
                  transition={SPRING_EYE}
                >
                  {/* Left Glossy Eye */}
                  <circle cx="64" cy="62" r={isError ? 8.6 : 9.8} fill="#18120D" />
                  <circle cx="67.2" cy="58.2" r="3" fill="#FFFFFF" />
                  <circle cx="60.6" cy="65.8" r="1.4" fill="#FFFFFF" opacity="0.85" />

                  {/* Right Glossy Eye */}
                  <circle cx="96" cy="62" r={isError ? 8.6 : 9.8} fill="#18120D" />
                  <circle cx="99.2" cy="58.2" r="3" fill="#FFFFFF" />
                  <circle cx="92.6" cy="65.8" r="1.4" fill="#FFFFFF" opacity="0.85" />
                </motion.g>
              )}

              {/* Gentle Surprised Brows on Auth Error */}
              {isError && (
                <g fill="none" stroke="#3E2511" strokeWidth="2.4" strokeLinecap="round">
                  <path d="M51 46 Q62 40 73 45" />
                  <path d="M109 46 Q98 40 87 45" />
                </g>
              )}

              {/* Curious Raised Brow on Email Typing or Submitting */}
              {(isEmail || isSubmitting) && (
                <path
                  d="M87 44 Q97 40 107 45"
                  fill="none"
                  stroke="#3E2511"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              )}

              {/* Warm Orange/Gold Beak */}
              <polygon points="80,69 86,77 80,82 74,77" fill="#F5A623" />
              <polygon points="80,76 86,77 80,82" fill="#D98218" />

              {/* FOREGROUND ARTICULATED WINGS — Cover Eyes on Password Focus & Peek on Reveal */}
              <motion.g
                data-testid="owl-wing-left"
                style={{ transformOrigin: "52px 84px" }}
                initial={false}
                animate={leftCoverPose}
                transition={canAnimate ? SPRING_WING : { duration: 0 }}
              >
                <path
                  d="M39 84 C36 62 49 45 68 48 C77 50 79 64 73 76 C66 88 45 94 39 84 Z"
                  fill="#59351A"
                  stroke="#3E2511"
                  strokeWidth="1.6"
                />
                {/* Feather detail lines */}
                <path
                  d="M49 58 C55 62 59 68 62 74 M57 54 C63 58 67 64 69 70"
                  fill="none"
                  stroke="#8A5A32"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                {/* Subtle golden trim on wingtip */}
                <path
                  d="M66 50 C72 52 75 58 73 65"
                  fill="none"
                  stroke="#D9A441"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  opacity="0.7"
                />
              </motion.g>

              <motion.g
                data-testid="owl-wing-right"
                style={{ transformOrigin: "108px 84px" }}
                initial={false}
                animate={rightCoverPose}
                transition={canAnimate ? SPRING_WING : { duration: 0 }}
              >
                <path
                  d="M121 84 C124 62 111 45 92 48 C83 50 81 64 87 76 C94 88 115 94 121 84 Z"
                  fill="#59351A"
                  stroke="#3E2511"
                  strokeWidth="1.6"
                />
                <path
                  d="M111 58 C105 62 101 68 98 74 M103 54 C97 58 93 64 91 70"
                  fill="none"
                  stroke="#8A5A32"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <path
                  d="M94 50 C88 52 85 58 87 65"
                  fill="none"
                  stroke="#D9A441"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  opacity="0.7"
                />
              </motion.g>
            </motion.g>
          </motion.g>
        </svg>
      </div>

      {/* Subtle status pill communicating Athena's live state cleanly */}
      <motion.span
        key={mood}
        initial={{ opacity: 0, y: 3 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className={cn(
          "mt-2 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-wide",
          isSuccess
            ? "border-success/30 bg-success-bg text-success"
            : isPassword || isPeek
              ? "border-gold-line bg-gold-tint text-gold-ink"
              : isError
                ? "border-danger/30 bg-danger-bg text-danger-ink"
                : "border-line bg-surface text-fg-3",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 rounded-full",
            isSuccess
              ? "bg-success"
              : isPassword || isPeek || isEmail || isSubmitting
                ? "bg-gold"
                : isError
                  ? "bg-danger"
                  : "bg-fg-3/50",
          )}
        />
        {MOOD_STATUS[mood]}
      </motion.span>
    </motion.div>
  );
}
