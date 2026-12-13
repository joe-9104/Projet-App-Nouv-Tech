"use client";

import { CheckCircle2, Clock } from "lucide-react";
import type { FocusSessionRecord } from "@/lib/focus/focus-types";

const MODE_BADGE: Record<FocusSessionRecord["mode"], string> = {
  pomodoro: "Pomodoro",
  deep_work: "Deep Work",
  custom: "Custom",
};

function formatDateShort(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function FocusHistory({
  sessions,
  backendAvailable,
}: {
  sessions: FocusSessionRecord[];
  backendAvailable: boolean | null;
}) {
  if (sessions.length === 0) {
    return (
      <div
        data-testid="focus-history-empty"
        className="rounded-xl border border-dashed border-line bg-canvas/50 px-4 py-7 text-center"
      >
        <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-gold-tint text-gold-ink">
          <Clock className="size-4" />
        </div>
        <p className="mt-3 text-xs font-semibold text-fg">No focus sessions recorded yet</p>
        <p className="mt-1 text-[11px] leading-relaxed text-fg-3">
          Completed sessions will appear here with their subject, objective, and duration.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5" data-testid="focus-history-list">
      {backendAvailable === false && (
        <p className="rounded-lg border border-line bg-canvas px-3 py-2 text-[11px] text-fg-2">
          Stored locally in this browser until{" "}
          <code className="font-mono text-[10px]">GET /api/focus/sessions/</code> is connected.
        </p>
      )}

      <ul className="space-y-2">
        {sessions.slice(0, 15).map((s) => (
          <li
            key={s.id}
            className="rounded-xl border border-line bg-surface p-3 shadow-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-fg">
                  {s.subject}
                  {s.chapter ? ` · ${s.chapter}` : ""}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-fg-2">{s.objective}</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gold-tint px-2 py-0.5 font-mono text-[10px] font-semibold text-gold-ink">
                <CheckCircle2 className="size-2.5" />
                {s.actualMinutes}m
              </span>
            </div>

            <div className="mt-2 flex items-center justify-between text-[10px] text-fg-3">
              <span>{MODE_BADGE[s.mode]}</span>
              <span>{formatDateShort(s.completedAt)}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
