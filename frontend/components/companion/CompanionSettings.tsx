"use client";

import { ArrowLeft, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CompanionEmotion, CompanionPreferences } from "@/lib/companion/companion-config";
import { cn } from "@/lib/utils";

export interface CompanionSettingsProps {
  prefs: CompanionPreferences;
  emotion: CompanionEmotion;
  onUpdatePrefs: (patch: Partial<CompanionPreferences>) => void;
  onToggleRest: () => void;
  onBack: () => void;
}

function ToggleRow({
  label,
  description,
  checked,
  onToggle,
}: {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <p className="text-xs font-medium text-fg">{label}</p>
        <p className="text-[11px] text-fg-3">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold",
          checked ? "bg-ink" : "bg-surface-2",
        )}
      >
        <span
          className={cn(
            "inline-block size-3.5 rounded-full transition-transform",
            checked ? "translate-x-4 bg-gold" : "translate-x-1 bg-fg-3",
          )}
        />
      </button>
    </div>
  );
}

export function CompanionSettings({
  prefs,
  emotion,
  onUpdatePrefs,
  onToggleRest,
  onBack,
}: CompanionSettingsProps) {
  const isResting = emotion === "sleeping";

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between border-b border-line-subtle pb-2.5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-2 transition-colors hover:text-fg"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Back to Athena
        </button>
        <span className="font-mono text-[10px] uppercase tracking-wider text-fg-3">
          Preferences
        </span>
      </div>

      <div className="divide-y divide-line-subtle">
        <ToggleRow
          label="Animations"
          description="Gentle floating, blinking, and reactions"
          checked={prefs.animationsEnabled}
          onToggle={() => onUpdatePrefs({ animationsEnabled: !prefs.animationsEnabled })}
        />
        <ToggleRow
          label="Contextual messages"
          description="Show brief encouragement popups"
          checked={prefs.messagesEnabled}
          onToggle={() => onUpdatePrefs({ messagesEnabled: !prefs.messagesEnabled })}
        />
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-line-subtle pt-2.5">
        <span className="text-xs font-medium text-fg">Widget size</span>
        <div className="inline-flex rounded-lg border border-line bg-canvas p-0.5 text-[11px]">
          {(["sm", "md"] as const).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => onUpdatePrefs({ size: sz })}
              className={cn(
                "rounded-md px-2.5 py-1 font-medium transition-colors",
                prefs.size === sz ? "bg-ink text-white" : "text-fg-2 hover:text-fg",
              )}
            >
              {sz === "sm" ? "Compact" : "Standard"}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-line-subtle pt-3">
        <Button variant="secondary" size="xs" onClick={onToggleRest}>
          <Moon className="size-3.5" aria-hidden />
          {isResting ? "Wake Athena" : "Rest mode"}
        </Button>
        <Button
          variant="ghost"
          size="xs"
          className="text-fg-3 hover:text-danger-ink"
          onClick={() => onUpdatePrefs({ enabled: false, minimized: true })}
        >
          Hide companion
        </Button>
      </div>
    </div>
  );
}
