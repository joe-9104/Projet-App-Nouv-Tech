"use client";

import { BookOpen, Clock, FileText, Play, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { useFocusMode } from "@/components/focus/FocusModeProvider";
import { useDocuments } from "@/features/documents/use-documents";
import {
  DEEP_WORK_PRESETS,
  OBJECTIVE_CATEGORIES,
  type FocusModeKind,
} from "@/lib/focus/focus-types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MODES: { id: FocusModeKind; label: string; detail: string }[] = [
  { id: "pomodoro", label: "Pomodoro", detail: "25 min focus · 5 min break" },
  { id: "deep_work", label: "Deep Work", detail: "45 / 60 / 90 min blocks" },
  { id: "custom", label: "Custom", detail: "Set your own duration" },
];

export function FocusObjectiveSelector() {
  const {
    snapshot,
    setMode,
    setFocusMinutes,
    setBreakMinutes,
    updateObjective,
    startSession,
  } = useFocusMode();
  const docsQuery = useDocuments();
  const documents = docsQuery.data?.results ?? [];

  const { config, objective } = snapshot;
  const currentCat =
    OBJECTIVE_CATEGORIES.find((c) => c.id === objective.category) ??
    OBJECTIVE_CATEGORIES[0];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto w-full max-w-[680px] space-y-6"
      data-testid="focus-objective-selector"
    >
      {/* Header */}
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-line bg-gold-tint px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-gold-ink">
          <Sparkles className="size-3" aria-hidden />
          Personal Study Room
        </span>
        <h1 className="mt-3 text-[26px] font-semibold leading-tight tracking-[-0.03em] text-fg sm:text-[32px]">
          What are you focusing on?
        </h1>
        <p className="mt-1.5 text-sm text-fg-2">
          Choose your cadence, set a clear study objective, and enter a distraction-free session.
        </p>
      </div>

      {/* Main Setup Card */}
      <div className="space-y-5 rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-7">
        {/* 1. Timer Mode Selector */}
        <div>
          <label className="eyebrow mb-2.5 flex items-center gap-1.5 text-[10px]">
            <Clock className="size-3.5 text-gold-ink" aria-hidden />
            Session Cadence
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {MODES.map((m) => {
              const active = config.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`focus-mode-${m.id}`}
                  onClick={() => setMode(m.id)}
                  className={cn(
                    "flex flex-col items-start rounded-xl border p-3 text-left transition-all duration-150",
                    active
                      ? "border-gold-line bg-gold-tint/70 shadow-xs"
                      : "border-line bg-canvas/50 hover:border-[#d2d2ce] hover:bg-canvas",
                  )}
                >
                  <span className="text-xs font-semibold text-fg">{m.label}</span>
                  <span className="mt-0.5 text-[11px] text-fg-3">{m.detail}</span>
                </button>
              );
            })}
          </div>

          {/* Deep Work Presets */}
          {config.mode === "deep_work" && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-fg-2">Duration:</span>
              {DEEP_WORK_PRESETS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  data-testid={`focus-preset-${mins}`}
                  onClick={() => setFocusMinutes(mins)}
                  className={cn(
                    "rounded-lg border px-3 py-1 font-mono text-xs font-medium transition-colors",
                    config.focusMinutes === mins
                      ? "border-ink bg-ink text-white"
                      : "border-line bg-canvas text-fg-2 hover:text-fg",
                  )}
                >
                  {mins} min
                </button>
              ))}
            </div>
          )}

          {/* Custom Duration Inputs */}
          {config.mode === "custom" && (
            <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-line-subtle bg-canvas/60 p-3">
              <div>
                <label
                  htmlFor="custom-focus-min"
                  className="block text-[11px] font-medium text-fg-2"
                >
                  Focus duration (min)
                </label>
                <input
                  id="custom-focus-min"
                  data-testid="custom-focus-minutes"
                  type="number"
                  min={5}
                  max={180}
                  value={config.focusMinutes}
                  onChange={(e) => setFocusMinutes(Number(e.target.value))}
                  className="mt-1 h-9 w-full rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-fg focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
                />
              </div>
              <div>
                <label
                  htmlFor="custom-break-min"
                  className="block text-[11px] font-medium text-fg-2"
                >
                  Break duration (min)
                </label>
                <input
                  id="custom-break-min"
                  type="number"
                  min={3}
                  max={30}
                  value={config.breakMinutes}
                  onChange={(e) => setBreakMinutes(Number(e.target.value))}
                  className="mt-1 h-9 w-full rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-fg focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
                />
              </div>
            </div>
          )}
        </div>

        {/* 2. Study Purpose Category */}
        <div className="border-t border-line pt-4">
          <label className="eyebrow mb-2.5 flex items-center gap-1.5 text-[10px]">
            <BookOpen className="size-3.5 text-gold-ink" aria-hidden />
            Study Purpose
          </label>
          <div className="flex flex-wrap gap-1.5">
            {OBJECTIVE_CATEGORIES.map((cat) => {
              const active = objective.category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => updateObjective({ category: cat.id })}
                  className={cn(
                    "rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "border-ink bg-ink text-white"
                      : "border-line bg-canvas/70 text-fg-2 hover:border-[#d2d2ce] hover:text-fg",
                  )}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Real Course Document Picker + Subject / Chapter / Objective */}
        <div className="space-y-3 border-t border-line pt-4">
          {documents.length > 0 && (
            <div>
              <label
                htmlFor="focus-doc-select"
                className="mb-1 flex items-center gap-1.5 text-xs font-medium text-fg-2"
              >
                <FileText className="size-3.5 text-fg-3" aria-hidden />
                Link an uploaded course PDF (optional)
              </label>
              <select
                id="focus-doc-select"
                value={objective.documentId ?? ""}
                onChange={(e) => {
                  const doc = documents.find((d) => d.id === e.target.value);
                  updateObjective({
                    documentId: doc?.id,
                    documentName: doc?.original_filename,
                    subject:
                      !objective.subject && doc
                        ? doc.original_filename.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ")
                        : objective.subject,
                  });
                }}
                className="h-9 w-full rounded-lg border border-line bg-canvas px-3 text-xs text-fg focus:border-gold focus:bg-surface focus:outline-none"
              >
                <option value="">No document attached</option>
                {documents.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.original_filename}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="focus-subject" className="mb-1 block text-xs font-medium text-fg-2">
                Subject / Course
              </label>
              <input
                id="focus-subject"
                data-testid="focus-subject-input"
                type="text"
                value={objective.subject}
                onChange={(e) => updateObjective({ subject: e.target.value })}
                placeholder="e.g., Parallel Programming"
                className="h-9 w-full rounded-lg border border-line bg-canvas px-3 text-xs text-fg placeholder:text-fg-3 focus:border-gold focus:bg-surface focus:outline-none focus:ring-2 focus:ring-gold/25"
              />
            </div>

            <div>
              <label htmlFor="focus-chapter" className="mb-1 block text-xs font-medium text-fg-2">
                Chapter / Topic (optional)
              </label>
              <input
                id="focus-chapter"
                type="text"
                value={objective.chapter}
                onChange={(e) => updateObjective({ chapter: e.target.value })}
                placeholder="e.g., OpenMP"
                className="h-9 w-full rounded-lg border border-line bg-canvas px-3 text-xs text-fg placeholder:text-fg-3 focus:border-gold focus:bg-surface focus:outline-none focus:ring-2 focus:ring-gold/25"
              />
            </div>
          </div>

          <div>
            <label htmlFor="focus-objective" className="mb-1 block text-xs font-medium text-fg-2">
              Session Objective
            </label>
            <input
              id="focus-objective"
              data-testid="focus-objective-input"
              type="text"
              value={objective.objectiveText}
              onChange={(e) => updateObjective({ objectiveText: e.target.value })}
              placeholder={currentCat.placeholder}
              className="h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-fg placeholder:text-fg-3 focus:border-gold focus:bg-surface focus:outline-none focus:ring-2 focus:ring-gold/25"
            />
          </div>
        </div>

        {/* Start CTA */}
        <div className="flex flex-col items-center justify-between gap-3 border-t border-line pt-4 sm:flex-row">
          <p className="font-mono text-xs text-fg-3">
            {config.focusMinutes} min focus · {config.breakMinutes} min break
          </p>
          <Button
            type="button"
            variant="gold"
            size="xl"
            onClick={startSession}
            data-testid="focus-begin-button"
            className="w-full rounded-full font-semibold shadow-sm sm:w-auto"
          >
            <Play className="size-4 fill-current" />
            Begin Focus Session
          </Button>
        </div>
      </div>
    </motion.div>
  );
}
