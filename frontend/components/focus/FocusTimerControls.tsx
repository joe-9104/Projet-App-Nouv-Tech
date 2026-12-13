"use client";

import { useState } from "react";
import { CheckCircle2, Pause, Play, Square } from "lucide-react";
import { motion } from "motion/react";
import { useFocusMode } from "@/components/focus/FocusModeProvider";
import { Button } from "@/components/ui/button";

export function FocusTimerControls() {
  const { snapshot, togglePause, stopSession, completeEarly } = useFocusMode();
  const [confirmStop, setConfirmStop] = useState(false);

  const isFocusing = snapshot.phase === "focusing";

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex flex-wrap items-center justify-center gap-3">
        <motion.div whileTap={{ scale: 0.97 }}>
          <Button
            type="button"
            variant="gold"
            size="xl"
            onClick={togglePause}
            data-testid="focus-play-pause"
            className="min-w-[168px] rounded-full font-semibold shadow-sm"
          >
            {isFocusing ? (
              <>
                <Pause className="size-4 fill-current" />
                Pause
              </>
            ) : (
              <>
                <Play className="size-4 fill-current" />
                Resume
              </>
            )}
          </Button>
        </motion.div>

        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={() => setConfirmStop(true)}
          data-testid="focus-stop-trigger"
          className="rounded-full"
        >
          <Square className="size-3.5" />
          End session
        </Button>
      </div>

      {confirmStop && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs shadow-sm"
        >
          <span className="text-fg-2">Finish or discard this session?</span>
          <button
            type="button"
            onClick={() => {
              setConfirmStop(false);
              completeEarly();
            }}
            data-testid="focus-complete-early"
            className="inline-flex items-center gap-1 rounded-md border border-gold-line bg-gold-tint px-2.5 py-1 font-semibold text-gold-ink transition-colors hover:bg-gold/25"
          >
            <CheckCircle2 className="size-3.5" />
            Log &amp; Finish
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirmStop(false);
              stopSession();
            }}
            data-testid="focus-confirm-discard"
            className="rounded-md border border-line bg-canvas px-2.5 py-1 font-medium text-fg-2 transition-colors hover:text-danger-ink"
          >
            Discard
          </button>
          <button
            type="button"
            onClick={() => setConfirmStop(false)}
            className="px-2 py-1 text-fg-3 hover:text-fg"
          >
            Keep going
          </button>
        </motion.div>
      )}
    </div>
  );
}
