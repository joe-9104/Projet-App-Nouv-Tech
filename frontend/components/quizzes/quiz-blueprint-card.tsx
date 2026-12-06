"use client";

import { Clock, FileCheck2, FileText, Layers, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Surface } from "@/components/ui/surface";
import { MasteryBadge, ConfidenceMeter } from "@/components/analytics/mastery-badges";
import { PreviewBadge } from "@/components/preview";
import { masteryState, MIN_OBSERVATIONS } from "@/lib/mastery";
import {
  DIFFICULTY_META,
  QUESTION_TYPE_META,
  type QuestionCount,
  type QuestionTypeId,
  type QuizDifficulty,
} from "@/features/quizzes/quiz-types";
import type { Concept, Course } from "@/types/learning";

interface QuizBlueprintCardProps {
  course: Course;
  documentLabel: string;
  isRealUploadedDoc: boolean;
  chapterLabel: string;
  selectedConcepts: Concept[];
  questionCount: QuestionCount;
  difficulty: QuizDifficulty;
  questionTypes: QuestionTypeId[];
  isGenerating: boolean;
  formId: string;
  integrationNote: string | null;
}

export function QuizBlueprintCard({
  course,
  documentLabel,
  isRealUploadedDoc,
  chapterLabel,
  selectedConcepts,
  questionCount,
  difficulty,
  questionTypes,
  isGenerating,
  formId,
  integrationNote,
}: QuizBlueprintCardProps) {
  const diffMeta = DIFFICULTY_META[difficulty];
  const estimatedMinutes = Math.max(
    4,
    Math.round((questionCount * diffMeta.secondsPerQuestion) / 60),
  );

  const unknownCount = selectedConcepts.filter(
    (c) => masteryState(c.accuracy, c.observations) === "unknown",
  ).length;

  return (
    <Surface className="flex flex-col overflow-hidden lg:sticky lg:top-6">
      {/* Top dark ink header band for crisp editorial contrast */}
      <div className="border-b border-line bg-ink px-5 py-4 text-white">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-gold">
            Assessment Blueprint
          </span>
          <PreviewBadge feature="quizzes" className="border-gold/40 bg-white/10 text-gold" />
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-xs text-side-muted">{course.code}</p>
            <h2 className="truncate text-base font-semibold tracking-[-0.015em] text-white">
              {course.title}
            </h2>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-mono text-xl font-semibold tabular text-gold">
              ~{estimatedMinutes} min
            </p>
            <p className="text-[11px] text-side-muted tabular">{questionCount} questions</p>
          </div>
        </div>
      </div>

      {/* Grounding provenance */}
      <div className="divide-y divide-line-subtle px-5">
        <div className="py-3.5">
          <p className="eyebrow mb-2">Source Grounding</p>
          <div className="flex items-start gap-2.5 text-[13px]">
            {isRealUploadedDoc ? (
              <FileCheck2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
            ) : (
              <FileText className="mt-0.5 size-4 shrink-0 text-fg-2" aria-hidden />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate font-medium text-fg">{documentLabel}</span>
                {isRealUploadedDoc ? (
                  <Badge tone="success">Uploaded PDF</Badge>
                ) : (
                  <Badge tone="neutral">Course lecture</Badge>
                )}
              </div>
              <p className="mt-0.5 text-xs text-fg-2">{chapterLabel}</p>
            </div>
          </div>
        </div>

        {/* Parameter specs */}
        <div className="grid grid-cols-2 gap-3 py-3.5 text-xs">
          <div className="rounded-md bg-canvas px-3 py-2">
            <span className="flex items-center gap-1.5 text-fg-3">
              <Clock className="size-3.5" aria-hidden />
              Calibration
            </span>
            <p className="mt-1 font-medium text-fg">{diffMeta.label}</p>
          </div>
          <div className="rounded-md bg-canvas px-3 py-2">
            <span className="flex items-center gap-1.5 text-fg-3">
              <Layers className="size-3.5" aria-hidden />
              Formats
            </span>
            <p className="mt-1 truncate font-medium text-fg">
              {questionTypes.map((t) => QUESTION_TYPE_META[t].badge).join(" · ") || "None"}
            </p>
          </div>
        </div>

        {/* Target Concept Mastery States */}
        <div className="py-3.5">
          <div className="mb-2.5 flex items-center justify-between">
            <p className="eyebrow">Target Concepts ({selectedConcepts.length})</p>
            <span className="text-[11px] text-fg-3">Current learner model</span>
          </div>

          {selectedConcepts.length === 0 ? (
            <p className="rounded-md border border-dashed border-line px-3 py-3 text-xs text-fg-2">
              Select at least one concept in the studio to preview current mastery and evidence depth.
            </p>
          ) : (
            <ul className="space-y-2">
              {selectedConcepts.map((concept) => {
                const state = masteryState(concept.accuracy, concept.observations);
                const isUnknown = state === "unknown";
                return (
                  <li
                    key={concept.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-line-subtle bg-canvas/60 px-2.5 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-fg">{concept.name}</p>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-fg-2">
                        {isUnknown ? (
                          <span className="font-mono tabular text-fg-3">
                            {concept.observations}/{MIN_OBSERVATIONS} obs · uncalibrated
                          </span>
                        ) : (
                          <>
                            <span className="font-mono tabular">
                              {concept.accuracy}% · {concept.observations} obs
                            </span>
                            <ConfidenceMeter
                              level={concept.confidence}
                              className="hidden sm:inline-flex [&>span:last-child]:sr-only"
                            />
                          </>
                        )}
                      </div>
                    </div>
                    <MasteryBadge state={state} className="shrink-0" />
                  </li>
                );
              })}
            </ul>
          )}

          {unknownCount > 0 && (
            <p className="mt-2.5 text-[11px] leading-4 text-fg-2">
              Note: {unknownCount === 1 ? "1 selected concept has" : `${unknownCount} selected concepts have`}{" "}
              fewer than {MIN_OBSERVATIONS} observations and remain{" "}
              <span className="font-medium text-fg">Unknown</span> until enough evidence is recorded.
            </p>
          )}
        </div>
      </div>

      {/* Generate CTA footer */}
      <div className="border-t border-line bg-canvas/70 px-5 py-4">
        <Button
          type="submit"
          form={formId}
          variant="gold"
          size="lg"
          loading={isGenerating}
          disabled={selectedConcepts.length === 0 || questionTypes.length === 0}
          className="w-full font-semibold"
        >
          <Sparkles className="size-4" aria-hidden />
          Generate Quiz
        </Button>

        {integrationNote ? (
          <p role="status" className="mt-2.5 text-xs leading-4 text-gold-ink">
            {integrationNote}
          </p>
        ) : (
          <p className="mt-2 text-center text-[11px] leading-4 text-fg-3">
            Grounded citations &amp; per-concept explanations included on completion.
          </p>
        )}
      </div>
    </Surface>
  );
}
