"use client";

import { ArrowRight, Compass, Sparkles } from "lucide-react";
import { LogoMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

export interface GuidedTourWelcomeProps {
  open: boolean;
  onStart: () => void;
  onDismiss: () => void;
}

export function GuidedTourWelcome({ open, onStart, onDismiss }: GuidedTourWelcomeProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onDismiss();
      }}
    >
      <DialogContent
        title="Welcome to Athenia"
        description="Your personal learning environment is ready. Discover the tools that will help you understand your courses, practice smarter and track your academic progress."
        className="max-w-md"
      >
        <div className="mt-4 space-y-5">
          <div className="flex items-center gap-3.5 rounded-xl border border-line bg-canvas/70 p-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-ink shadow-xs">
              <LogoMark tone="light" className="size-6" />
            </span>
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-gold-ink">
                <Sparkles className="size-3" aria-hidden />
                Interactive 10-Step Walkthrough
              </p>
              <p className="mt-0.5 text-xs leading-5 text-fg-2">
                Takes about 60 seconds. You can skip, pause, or restart at any time from the top bar.
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
            <Button variant="secondary" size="md" onClick={onDismiss}>
              Maybe Later
            </Button>
            <Button variant="gold" size="md" onClick={onStart}>
              <Compass className="size-4" aria-hidden />
              Start Exploring
              <ArrowRight className="size-3.5" aria-hidden />
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
