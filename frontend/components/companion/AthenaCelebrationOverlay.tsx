"use client";

import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Award, CheckCircle2, Sparkles, X } from "lucide-react";
import { CompanionCharacter } from "@/components/companion/CompanionCharacter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface PerfectScoreCelebrationData {
  scorePercent: number;
  correctCount?: number;
  totalQuestions?: number;
  level: number;
}

const CONFETTI_PIECES = [
  { left: "10%", delay: 0.0, color: "#F5B91B", rotate: 25 },
  { left: "22%", delay: 0.12, color: "#27866B", rotate: -35 },
  { left: "34%", delay: 0.05, color: "#D9A441", rotate: 45 },
  { left: "48%", delay: 0.18, color: "#F5B91B", rotate: -20 },
  { left: "62%", delay: 0.08, color: "#27866B", rotate: 30 },
  { left: "74%", delay: 0.22, color: "#D9A441", rotate: -40 },
  { left: "86%", delay: 0.14, color: "#F5B91B", rotate: 20 },
];

export function AthenaCelebrationOverlay({
  data,
  onClose,
}: {
  data: PerfectScoreCelebrationData | null;
  onClose: () => void;
}) {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!data) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [data, onClose]);

  return (
    <AnimatePresence>
      {data && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Perfect score celebration"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/55 p-4 backdrop-blur-[2px]"
        >
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 10 }}
            transition={{ type: "spring", stiffness: 320, damping: 24 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md overflow-hidden rounded-2xl border border-gold-line bg-surface shadow-2xl"
          >
            {/* Subtle Floating Confetti Ribbons inside Header */}
            <div className="relative overflow-hidden bg-ink px-6 pb-6 pt-7 text-center text-white">
              {!prefersReduced &&
                CONFETTI_PIECES.map((c, idx) => (
                  <motion.span
                    key={idx}
                    aria-hidden
                    style={{ left: c.left, backgroundColor: c.color }}
                    initial={{ top: -12, opacity: 0, rotate: 0 }}
                    animate={{ top: "110%", opacity: [0, 1, 1, 0], rotate: c.rotate * 4 }}
                    transition={{
                      duration: 2.4,
                      delay: c.delay,
                      repeat: Infinity,
                      ease: "easeIn",
                    }}
                    className="pointer-events-none absolute h-2.5 w-1.5 rounded-xs"
                  />
                ))}

              <button
                type="button"
                onClick={onClose}
                aria-label="Close celebration"
                className="absolute right-3.5 top-3.5 flex size-8 items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="size-4" aria-hidden />
              </button>

              <div className="relative mx-auto flex justify-center">
                <CompanionCharacter
                  emotion="celebrating"
                  level={data.level}
                  size="lg"
                  animated
                />
              </div>

              <div className="mt-2 flex justify-center">
                <Badge tone="gold" className="font-mono text-[11px] font-semibold">
                  <Sparkles className="size-3" aria-hidden />
                  PERFECT SCORE · {data.scorePercent}%
                </Badge>
              </div>
            </div>

            {/* Clean Congratulation Body */}
            <div className="space-y-4 px-6 py-6 text-center">
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-fg">
                  Félicitations ! Flawless Mastery
                </h2>
                <p className="mt-1.5 text-sm leading-6 text-fg-2">
                  You answered every single question correctly! Athena is thrilled with your precision and focus.
                </p>
              </div>

              {data.correctCount !== undefined && data.totalQuestions !== undefined && (
                <div className="inline-flex items-center gap-2 rounded-xl border border-success/25 bg-success-bg/70 px-4 py-2 text-xs font-semibold text-success">
                  <CheckCircle2 className="size-4" aria-hidden />
                  <span className="font-mono tabular">
                    {data.correctCount} / {data.totalQuestions} questions correct
                  </span>
                </div>
              )}

              <div className="pt-2">
                <Button variant="gold" size="md" onClick={onClose} className="w-full font-semibold">
                  <Award className="size-4" aria-hidden />
                  View Detailed Results
                </Button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
