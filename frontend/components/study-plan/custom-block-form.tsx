"use client";

import { useState, type FormEvent } from "react";
import { HardDrive, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/controls";
import { Field, Input } from "@/components/ui/input";
import type { AddCustomBlockInput } from "@/features/recommendations/use-study-plan";
import { cn } from "@/lib/utils";
import type { Course } from "@/types/learning";

const DURATION_PRESETS = [15, 25, 45, 60];
const DAY_SLOTS = [
  "Today · Evening",
  "Tomorrow · Morning",
  "Tomorrow · Afternoon",
  "This Weekend",
];

export function CustomBlockForm({
  courses,
  defaultCourseId,
  onAdd,
  onClose,
}: {
  courses: Course[];
  defaultCourseId?: string;
  onAdd: (input: AddCustomBlockInput) => void;
  onClose: () => void;
}) {
  const initialCourse =
    defaultCourseId && courses.some((c) => c.id === defaultCourseId)
      ? defaultCourseId
      : (courses[0]?.id ?? "cs229");

  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState(initialCourse);
  const [minutes, setMinutes] = useState<number>(25);
  const [daySlot, setDaySlot] = useState(DAY_SLOTS[0]);
  const [action, setAction] = useState<"workspace" | "quiz">("workspace");
  const [objective, setObjective] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned) {
      setError("Enter a concise title for your study block.");
      return;
    }
    setError(null);
    onAdd({
      title: cleaned,
      courseId,
      daySlot,
      minutes,
      objective: objective.trim() || undefined,
      action,
    });
    setTitle("");
    setObjective("");
    onClose();
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Add a custom study block"
      className="rounded-xl border border-gold-line bg-surface p-5 shadow-xs"
    >
      <div className="flex items-start justify-between gap-3 border-b border-line-subtle pb-3.5">
        <div>
          <p className="eyebrow text-gold-ink">Custom Study Block</p>
          <h3 className="mt-0.5 text-[15px] font-semibold text-fg">
            Schedule a self-directed session
          </h3>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={onClose}
          aria-label="Close custom study block form"
        >
          <X className="size-4" aria-hidden />
        </Button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12">
        <Field
          label="Study block title"
          htmlFor="custom-block-title"
          error={error ?? undefined}
          className="sm:col-span-7"
        >
          <Input
            id="custom-block-title"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g., Re-derive Beta–Binomial posterior proof"
            aria-invalid={Boolean(error)}
            className="h-9 text-[13px]"
            autoFocus
          />
        </Field>

        <Field
          label="Course"
          htmlFor="custom-block-course"
          className="sm:col-span-5"
        >
          <Select value={courseId} onValueChange={setCourseId}>
            <SelectTrigger id="custom-block-course" className="h-9 text-[13px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {courses.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.code} · {c.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <div className="space-y-1.5 sm:col-span-6">
          <span className="block text-[13px] font-medium text-fg">
            Estimated duration
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {DURATION_PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                aria-pressed={minutes === mins}
                onClick={() => setMinutes(mins)}
                className={cn(
                  "h-8 rounded-md border px-2.5 font-mono text-xs font-medium tabular transition-colors",
                  minutes === mins
                    ? "border-ink bg-ink text-white"
                    : "border-line bg-surface text-fg-2 hover:border-[#cfcfca] hover:text-fg",
                )}
              >
                {mins} min
              </button>
            ))}
            <Input
              type="number"
              min={5}
              max={180}
              step={5}
              value={minutes}
              onChange={(e) =>
                setMinutes(Math.max(5, Math.min(180, Number(e.target.value) || 25)))
              }
              aria-label="Custom duration in minutes"
              className="h-8 w-20 font-mono text-xs tabular"
            />
          </div>
        </div>

        <Field
          label="Target slot"
          htmlFor="custom-block-slot"
          className="sm:col-span-3"
        >
          <Select value={daySlot} onValueChange={setDaySlot}>
            <SelectTrigger id="custom-block-slot" className="h-9 text-[13px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DAY_SLOTS.map((slot) => (
                <SelectItem key={slot} value={slot}>
                  {slot}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <div className="space-y-1.5 sm:col-span-3">
          <span className="block text-[13px] font-medium text-fg">
            Session mode
          </span>
          <div className="grid grid-cols-2 rounded-md border border-line bg-surface-2 p-0.5">
            <button
              type="button"
              aria-pressed={action === "workspace"}
              onClick={() => setAction("workspace")}
              className={cn(
                "h-8 rounded text-xs font-medium transition-colors",
                action === "workspace"
                  ? "bg-surface text-fg shadow-xs"
                  : "text-fg-2 hover:text-fg",
              )}
            >
              Session
            </button>
            <button
              type="button"
              aria-pressed={action === "quiz"}
              onClick={() => setAction("quiz")}
              className={cn(
                "h-8 rounded text-xs font-medium transition-colors",
                action === "quiz"
                  ? "bg-surface text-fg shadow-xs"
                  : "text-fg-2 hover:text-fg",
              )}
            >
              Quiz
            </button>
          </div>
        </div>

        <Field
          label="Study objective (optional)"
          htmlFor="custom-block-objective"
          className="sm:col-span-12"
        >
          <Input
            id="custom-block-objective"
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            placeholder="What concrete outcome do you want by the end of this block?"
            className="h-9 text-[13px]"
          />
        </Field>
      </div>

      <div className="mt-4 flex flex-col gap-3 border-t border-line-subtle pt-3.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="inline-flex items-center gap-1.5 text-xs text-fg-2">
          <HardDrive className="size-3.5 shrink-0 text-gold-ink" aria-hidden />
          <span>
            <strong className="font-medium text-fg">Saved on this device</strong>{" "}
            — stored in browser storage until the study-plan backend connects.
          </span>
        </p>

        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="gold" size="sm">
            <Plus className="size-4" aria-hidden />
            Add to Study Path
          </Button>
        </div>
      </div>
    </form>
  );
}
