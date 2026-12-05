"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlignLeft,
  ArrowUp,
  BookMarked,
  DatabaseZap,
  Feather,
  FileText,
  Lightbulb,
  ListChecks,
  NotebookPen,
  Quote,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { PreviewBadge } from "@/components/preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { useRagTutor } from "@/features/ai/use-rag-tutor";
import { useWorkspaceConversation } from "@/features/ai/use-workspace-storage";
import { useSavedSummaries } from "@/features/summaries/use-saved-summaries";
import { isDemoDocument, type QuickActionKind } from "@/features/ai/workspace-types";
import { cn } from "@/lib/utils";
import type { BackendDocumentStatus } from "@/types/api";
import { TutorMessageCard } from "./tutor-message-card";

export interface PendingTutorAction {
  kind: QuickActionKind;
  text: string;
  pageNumber: number;
  token: number;
}

interface AiTutorPanelProps {
  documentId: string;
  documentTitle: string;
  totalPages: number;
  currentPage: number;
  documentStatus?: BackendDocumentStatus;
  isIndexing?: boolean;
  onIndexDocument?: () => void;
  quotedPassage: { text: string; pageNumber: number } | null;
  onClearQuote: () => void;
  pendingAction: PendingTutorAction | null;
  onConsumePendingAction: () => void;
  onCiteClick: (pageNumber: number, snippet?: string) => void;
}

const QUICK_ACTIONS: Array<{
  kind: Exclude<QuickActionKind, "ask">;
  label: string;
  icon: typeof Lightbulb;
}> = [
  { kind: "explain", label: "Explain", icon: Lightbulb },
  { kind: "summarize", label: "Summarize", icon: AlignLeft },
  { kind: "simplify", label: "Simplify", icon: Feather },
  { kind: "quiz", label: "Generate Quiz", icon: ListChecks },
  { kind: "notes", label: "Create Study Notes", icon: NotebookPen },
];

export function AiTutorPanel({
  documentId,
  documentTitle,
  totalPages,
  currentPage,
  documentStatus,
  isIndexing,
  onIndexDocument,
  quotedPassage,
  onClearQuote,
  pendingAction,
  onConsumePendingAction,
  onCiteClick,
}: AiTutorPanelProps) {
  const router = useRouter();
  const isDemo = isDemoDocument(documentId);
  const { saveSummaryDraft } = useSavedSummaries();

  const { messages, appendMessage, replaceLastAssistant, clearConversation } =
    useWorkspaceConversation(documentId);
  const { isSearching, submitQuery, retryLast, canRetry } = useRagTutor({
    documentId,
    appendMessage,
    replaceLastAssistant,
  });

  const [draft, setDraft] = useState("");
  const [scopeToPage, setScopeToPage] = useState(false);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const consumedTokenRef = useRef<number | null>(null);

  // Auto-resize composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [draft]);

  // Smooth scroll to latest message
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, isSearching]);

  // Handle actions sent from the floating SelectionToolbar or Highlights rail
  useEffect(() => {
    if (!pendingAction || consumedTokenRef.current === pendingAction.token) return;
    consumedTokenRef.current = pendingAction.token;
    onConsumePendingAction();

    const quote = { text: pendingAction.text, pageNumber: pendingAction.pageNumber };
    if (pendingAction.kind === "ask") {
      textareaRef.current?.focus();
      return;
    }

    const promptMap: Record<Exclude<QuickActionKind, "ask">, string> = {
      explain: `Explain this passage from Page ${quote.pageNumber} in depth`,
      summarize: `Summarize the key point of this passage on Page ${quote.pageNumber}`,
      simplify: `Simplify this passage from Page ${quote.pageNumber} with clear intuition`,
      notes: `Create structured study notes from this passage on Page ${quote.pageNumber}`,
      quiz: `Test my understanding of this passage on Page ${quote.pageNumber}`,
    };

    void submitQuery({
      prompt: promptMap[pendingAction.kind],
      retrievalQuery: quote.text.slice(0, 420),
      actionKind: pendingAction.kind,
      scopedPage: quote.pageNumber,
      quotedPassage: quote,
    });
    onClearQuote();
  }, [pendingAction, onConsumePendingAction, submitQuery, onClearQuote]);

  const latestAssistantId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "assistant") return messages[i].id;
    }
    return null;
  }, [messages]);

  const handleQuickAction = (kind: Exclude<QuickActionKind, "ask">) => {
    if (kind === "quiz") {
      toast.info("Opening Quiz Center for this document");
      router.push(`/quizzes?doc=${encodeURIComponent(documentId)}`);
      return;
    }

    const activePage = quotedPassage?.pageNumber ?? currentPage;
    const scopeTarget = quotedPassage
      ? `this selected passage (Page ${quotedPassage.pageNumber})`
      : scopeToPage
        ? `Page ${activePage}`
        : `Page ${activePage} of ${documentTitle}`;

    const labelMap: Record<Exclude<QuickActionKind, "ask" | "quiz">, string> = {
      explain: `Explain the core concepts in ${scopeTarget}`,
      summarize: `Summarize the main takeaways in ${scopeTarget}`,
      simplify: `Simplify the technical details in ${scopeTarget} with intuition`,
      notes: `Create structured exam-ready study notes for ${scopeTarget}`,
    };

    const retrievalMap: Record<Exclude<QuickActionKind, "ask" | "quiz">, string> = {
      explain: quotedPassage?.text ?? "key definitions theorems equations explanation",
      summarize: quotedPassage?.text ?? "main summary key takeaways conclusions",
      simplify: quotedPassage?.text ?? "intuition examples core idea overview",
      notes: quotedPassage?.text ?? "definitions equations properties important notes",
    };

    void submitQuery({
      prompt: labelMap[kind],
      retrievalQuery: retrievalMap[kind],
      actionKind: kind,
      scopedPage: quotedPassage ? quotedPassage.pageNumber : scopeToPage ? currentPage : null,
      quotedPassage: quotedPassage ?? null,
    });
    if (quotedPassage) onClearQuote();
  };

  const handleSend = () => {
    const clean = draft.trim();
    if (!clean || isSearching) return;
    setDraft("");
    const activeQuote = quotedPassage;
    if (activeQuote) onClearQuote();

    void submitQuery({
      prompt: clean,
      actionKind: "ask",
      scopedPage: scopeToPage ? currentPage : null,
      quotedPassage: activeQuote,
    });
  };

  const starterPrompts = isDemo
    ? [
        "How do residual skip connections prevent vanishing gradients?",
        "Compare ReLU vs. Sigmoid derivatives on Page 15",
        "Summarize reverse-mode AD and the Baur–Strassen principle",
      ]
    : [
        "Find the main definitions and key theorems in this document",
        `Search key equations and concepts on Page ${currentPage}`,
        "Retrieve core takeaways and summary points",
      ];

  const isDocProcessing = !isDemo && (documentStatus === "pending" || documentStatus === "processing");

  return (
    <section
      aria-label="Athenia AI Tutor"
      className="flex h-full min-h-0 flex-col border-l border-line bg-canvas"
    >
      {/* Signature Golden Accent Header */}
      <div className="shrink-0 border-b border-line bg-surface px-4 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-ink text-gold shadow-xs">
              <Sparkles className="size-3.5" aria-hidden />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-[13.5px] font-semibold leading-4 text-fg">
                  Athenia AI Tutor
                </h2>
                {isDemo ? (
                  <PreviewBadge feature="aiChat" />
                ) : (
                  <Badge tone="gold" className="text-[10px]">
                    RAG Search · Live
                  </Badge>
                )}
              </div>
              <p className="mt-0.5 truncate font-mono text-[11px] tabular text-fg-3">
                Grounded in {totalPages > 0 ? `${totalPages} pages` : "your document"}
                {currentPage > 0 ? ` · Viewing p.${currentPage}` : ""}
              </p>
            </div>
          </div>

          {messages.length > 0 && (
            <Tooltip content="Clear conversation">
              <button
                type="button"
                onClick={() => {
                  clearConversation();
                  toast.success("Conversation cleared");
                }}
                aria-label="Clear conversation"
                className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
              >
                <Trash2 className="size-3.5" aria-hidden />
                <span className="hidden sm:inline">Clear</span>
              </button>
            </Tooltip>
          )}
        </div>

        {/* Contextual Quick Action chips */}
        <div className="no-scrollbar mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {QUICK_ACTIONS.map(({ kind, label, icon: Icon }) => (
            <button
              key={kind}
              type="button"
              disabled={isSearching}
              onClick={() => handleQuickAction(kind)}
              className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-line bg-canvas px-2.5 text-[11.5px] font-medium text-fg-2 transition-colors hover:border-gold-line hover:bg-gold-tint hover:text-fg disabled:opacity-50"
            >
              <Icon className="size-3 text-champagne" aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Honest retrieval note for real documents */}
      {!isDemo && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line-subtle bg-gold-tint/45 px-4 py-1.5 text-[11.5px] text-gold-ink">
          <span className="min-w-0 truncate">
            Live semantic passage retrieval via <code className="font-mono text-[10.5px]">/api/documents/search/</code>.
          </span>
          {isDocProcessing ? (
            <span className="shrink-0 font-mono text-[10.5px]">Extracting…</span>
          ) : (
            onIndexDocument && (
              <button
                type="button"
                onClick={onIndexDocument}
                disabled={isIndexing || documentStatus !== "ready"}
                className="inline-flex shrink-0 items-center gap-1 font-medium underline decoration-gold-line underline-offset-2 hover:text-fg disabled:opacity-50"
              >
                <DatabaseZap className="size-3" aria-hidden />
                {isIndexing ? "Indexing…" : "Index"}
              </button>
            )
          )}
        </div>
      )}

      {/* Conversation history stream */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-center py-6">
            <div className="rounded-xl border border-line bg-surface p-5 shadow-xs">
              <div className="mb-3 flex size-9 items-center justify-center rounded-lg border border-gold-line bg-gold-tint text-gold-ink">
                <BookMarked className="size-4 text-champagne" aria-hidden />
              </div>
              <h3 className="text-[14.5px] font-semibold text-fg">
                Ask anything inside this document
              </h3>
              <p className="mt-1 text-[12.5px] leading-5 text-fg-2">
                {isDemo
                  ? "Select any passage on the left to explain, simplify, or highlight—or click a cited source chip to jump straight to that page."
                  : "Every query runs semantic search across your indexed PDF chunks and returns clickable page & section citations."}
              </p>

              {isDocProcessing && (
                <div className="mt-3 rounded-lg border border-warning/30 bg-warning-bg px-3 py-2 text-xs text-warning-ink">
                  This PDF is still being extracted. Once status reaches <strong>Ready</strong>, click <strong>Index</strong> to enable semantic retrieval.
                </div>
              )}

              <div className="mt-4 space-y-1.5">
                <p className="eyebrow">Try asking</p>
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isSearching}
                    onClick={() =>
                      void submitQuery({
                        prompt,
                        scopedPage: scopeToPage ? currentPage : null,
                      })
                    }
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-line bg-canvas/70 px-3 py-2 text-left text-[12.5px] text-fg transition-colors hover:border-gold-line hover:bg-gold-tint/50"
                  >
                    <span className="min-w-0 flex-1">{prompt}</span>
                    <ArrowUp className="size-3.5 shrink-0 rotate-45 text-fg-3" aria-hidden />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg) => (
              <TutorMessageCard
                key={msg.id}
                message={msg}
                isLatestAssistant={msg.id === latestAssistantId}
                isSearching={isSearching}
                isIndexing={isIndexing}
                canRetry={canRetry}
                onRetry={retryLast}
                onIndexDocument={onIndexDocument}
                onCiteClick={onCiteClick}
                onSaveSummary={(savedMsg) => {
                  const pages = Array.from(
                    new Set(
                      (savedMsg.citations ?? []).map((c) => c.pageStart),
                    ),
                  );
                  const passageText =
                    savedMsg.passages && savedMsg.passages.length > 0
                      ? "\n\n" + savedMsg.passages.map((p) => `• ${p.text}`).join("\n\n")
                      : "";
                  void saveSummaryDraft({
                    documentId,
                    documentTitle,
                    courseId: isDemo ? "cs229" : "general",
                    courseCode: isDemo ? "CS 229" : "PDF",
                    title: `${documentTitle.slice(0, 46)} — Page ${pages[0] ?? currentPage}`,
                    content: `${savedMsg.content}${passageText}`,
                    sourcePages: pages.length > 0 ? pages : [currentPage],
                  });
                }}
                onFollowUpClick={(prompt) =>
                  void submitQuery({
                    prompt,
                    scopedPage: scopeToPage ? currentPage : null,
                  })
                }
              />
            ))}

            {/* Typing / Searching indicator */}
            {isSearching && (
              <div className="flex items-center gap-2.5 animate-fade-in" role="status" aria-live="polite">
                <div className="flex size-6 shrink-0 items-center justify-center rounded-md border border-gold-line bg-gold-tint text-gold-ink">
                  <Sparkles className="size-3.5 text-champagne" aria-hidden />
                </div>
                <div className="inline-flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5 shadow-xs">
                  <span className="flex items-center gap-1" aria-hidden>
                    <span className="size-1.5 rounded-full bg-gold animate-typing" />
                    <span className="size-1.5 rounded-full bg-gold animate-typing [animation-delay:180ms]" />
                    <span className="size-1.5 rounded-full bg-gold animate-typing [animation-delay:360ms]" />
                  </span>
                  <span className="text-xs font-medium text-fg-2">
                    {isDemo ? "Grounding response with citations…" : "Searching indexed chunks…"}
                  </span>
                </div>
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-line bg-surface p-3">
        {/* Selected-text quote chip */}
        {quotedPassage && (
          <div className="mb-2 flex items-start justify-between gap-2 rounded-lg border border-gold-line bg-gold-tint/70 px-2.5 py-2">
            <div className="flex min-w-0 items-start gap-2">
              <Quote className="mt-0.5 size-3.5 shrink-0 text-gold-ink" aria-hidden />
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wide text-gold-ink">
                  Quoted from Page {quotedPassage.pageNumber}
                </p>
                <p className="line-clamp-2 text-xs leading-4 text-fg">
                  “{quotedPassage.text}”
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClearQuote}
              aria-label="Remove quoted passage"
              className="inline-flex size-5 shrink-0 items-center justify-center rounded text-gold-ink transition-colors hover:bg-gold/25"
            >
              <X className="size-3" />
            </button>
          </div>
        )}

        <div className="rounded-xl border border-line bg-canvas transition-colors focus-within:border-champagne focus-within:bg-surface focus-within:shadow-xs">
          <textarea
            ref={textareaRef}
            rows={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={
              quotedPassage
                ? "Ask a question about this selected passage…"
                : scopeToPage
                  ? `Search or ask about Page ${currentPage}…`
                  : "Ask a question or search passages in this document…"
            }
            aria-label="Ask Athenia AI Tutor"
            className="max-h-32 w-full resize-none bg-transparent px-3 pt-2.5 pb-1.5 text-[13.5px] leading-5 text-fg placeholder:text-fg-3 focus:outline-none"
          />

          <div className="flex items-center justify-between gap-2 px-2 pb-2 pt-0.5">
            {/* Cite Page N scope toggle chip */}
            <button
              type="button"
              onClick={() => setScopeToPage((v) => !v)}
              aria-pressed={scopeToPage}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md border px-2 font-mono text-[11px] font-medium transition-colors",
                scopeToPage
                  ? "border-gold-line bg-gold-tint text-gold-ink"
                  : "border-transparent text-fg-2 hover:bg-surface-2 hover:text-fg",
              )}
            >
              <FileText className="size-3" aria-hidden />
              Cite Page {currentPage}
            </button>

            <div className="flex items-center gap-2">
              <span className="hidden font-mono text-[10px] text-fg-3 sm:inline">
                Enter to send
              </span>
              <Button
                size="icon-xs"
                variant={draft.trim() ? "gold" : "secondary"}
                disabled={!draft.trim() || isSearching}
                onClick={handleSend}
                aria-label="Send message"
              >
                <ArrowUp className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
