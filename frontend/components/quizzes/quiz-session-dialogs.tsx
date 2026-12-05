"use client";

import { AlertTriangle, CheckCircle2, Flag, LogOut, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";

interface QuizExitDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  answeredCount: number;
  totalCount: number;
  onSaveAndExit: () => void;
  onDiscardAndExit: () => void;
}

export function QuizExitDialog({
  open,
  onOpenChange,
  answeredCount,
  totalCount,
  onSaveAndExit,
  onDiscardAndExit,
}: QuizExitDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Leave active assessment?"
        description="Your progress is stored locally in this session so you can resume right where you left off from the Quiz Center."
      >
        <div className="mt-4 rounded-lg border border-line bg-canvas px-4 py-3 text-[13px] text-fg-2">
          <div className="flex items-center justify-between">
            <span>Recorded answers</span>
            <span className="font-mono font-semibold text-fg tabular">
              {answeredCount} / {totalCount}
            </span>
          </div>
        </div>

        <DialogFooter className="sm:justify-between">
          <Button variant="danger-ghost" size="sm" onClick={onDiscardAndExit}>
            <Trash2 className="size-3.5" aria-hidden />
            Discard session
          </Button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
              Continue quiz
            </Button>
            <Button variant="primary" size="sm" onClick={onSaveAndExit}>
              <LogOut className="size-3.5" aria-hidden />
              Save &amp; Exit
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface QuizSubmitDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  answeredCount: number;
  unansweredCount: number;
  flaggedCount: number;
  totalCount: number;
  isSubmitting: boolean;
  timeExpired?: boolean;
  onJumpToFirstUnanswered: () => void;
  onJumpToFirstFlagged: () => void;
  onConfirmSubmit: () => void;
}

export function QuizSubmitDialog({
  open,
  onOpenChange,
  answeredCount,
  unansweredCount,
  flaggedCount,
  totalCount,
  isSubmitting,
  timeExpired,
  onJumpToFirstUnanswered,
  onJumpToFirstFlagged,
  onConfirmSubmit,
}: QuizSubmitDialogProps) {
  return (
    <Dialog open={open} onOpenChange={timeExpired ? undefined : onOpenChange}>
      <DialogContent
        hideClose={timeExpired}
        title={timeExpired ? "Time elapsed — submit assessment" : "Submit assessment for grading?"}
        description={
          timeExpired
            ? "Your allotted time has ended. Submit now to inspect your concept breakdown and grounded explanations."
            : "Review your completion summary before generating your concept mastery report."
        }
      >
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="rounded-lg border border-line bg-canvas p-3 text-center">
            <div className="inline-flex items-center gap-1 text-[11px] font-medium text-fg-2">
              <CheckCircle2 className="size-3.5 text-success" aria-hidden />
              Answered
            </div>
            <p className="mt-1 font-mono text-xl font-semibold text-fg tabular">
              {answeredCount}
              <span className="text-xs font-normal text-fg-3">/{totalCount}</span>
            </p>
          </div>

          <div className="rounded-lg border border-line bg-canvas p-3 text-center">
            <div className="inline-flex items-center gap-1 text-[11px] font-medium text-fg-2">
              <AlertTriangle
                className={unansweredCount > 0 ? "size-3.5 text-warning" : "size-3.5 text-fg-3"}
                aria-hidden
              />
              Unanswered
            </div>
            <p
              className={
                unansweredCount > 0
                  ? "mt-1 font-mono text-xl font-semibold text-warning-ink tabular"
                  : "mt-1 font-mono text-xl font-semibold text-fg tabular"
              }
            >
              {unansweredCount}
            </p>
          </div>

          <div className="rounded-lg border border-line bg-canvas p-3 text-center">
            <div className="inline-flex items-center gap-1 text-[11px] font-medium text-fg-2">
              <Flag
                className={flaggedCount > 0 ? "size-3.5 text-gold-ink" : "size-3.5 text-fg-3"}
                aria-hidden
              />
              Flagged
            </div>
            <p className="mt-1 font-mono text-xl font-semibold text-fg tabular">{flaggedCount}</p>
          </div>
        </div>

        {!timeExpired && (unansweredCount > 0 || flaggedCount > 0) && (
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gold-line bg-gold-tint/70 px-3.5 py-2.5 text-xs text-fg">
            <span className="text-fg-2">
              {unansweredCount > 0
                ? `${unansweredCount} unanswered ${unansweredCount === 1 ? "question" : "questions"} will be marked incorrect.`
                : `${flaggedCount} flagged ${flaggedCount === 1 ? "question is" : "questions are"} marked for review.`}
            </span>
            <div className="flex items-center gap-2">
              {unansweredCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    onJumpToFirstUnanswered();
                  }}
                  className="font-medium text-gold-ink underline decoration-gold-line underline-offset-4 hover:text-ink"
                >
                  Review unanswered
                </button>
              )}
              {flaggedCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    onJumpToFirstFlagged();
                  }}
                  className="font-medium text-gold-ink underline decoration-gold-line underline-offset-4 hover:text-ink"
                >
                  Review flagged
                </button>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          {!timeExpired && (
            <Button
              variant="secondary"
              size="md"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Back to quiz
            </Button>
          )}
          <Button
            variant="gold"
            size="md"
            loading={isSubmitting}
            onClick={onConfirmSubmit}
            className="font-semibold"
          >
            <Send className="size-3.5" aria-hidden />
            Submit &amp; View Report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
