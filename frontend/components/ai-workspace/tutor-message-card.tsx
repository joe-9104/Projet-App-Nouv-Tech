"use client";

import { useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  BookMarked,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Image as ImageIcon,
  Layers,
  Quote,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  formatCitationLabel,
  type WorkspaceMessage,
  type WorkspacePassage,
} from "@/features/ai/workspace-types";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface TutorMessageCardProps {
  message: WorkspaceMessage;
  isLatestAssistant: boolean;
  isSearching: boolean;
  isIndexing?: boolean;
  canRetry: boolean;
  onRetry: () => void;
  onIndexDocument?: () => void;
  onCiteClick: (pageNumber: number, snippet?: string) => void;
  onFollowUpClick: (prompt: string) => void;
  onSaveSummary?: (message: WorkspaceMessage) => void;
}

function FormattedContent({ content }: { content: string }) {
  return (
    <div className="space-y-2.5 text-[13.5px] leading-[22px] text-fg/90">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h3 className="mt-3.5 border-b border-line-subtle pb-1.5 text-[15px] font-semibold tracking-[-0.015em] text-fg first:mt-0">
              {children}
            </h3>
          ),
          h2: ({ children }) => (
            <h3 className="mt-3.5 text-[14.5px] font-semibold tracking-[-0.01em] text-fg first:mt-0">
              {children}
            </h3>
          ),
          h3: ({ children }) => (
            <h4 className="mt-3 text-[13.5px] font-semibold text-fg first:mt-0">{children}</h4>
          ),
          p: ({ children }) => <p className="leading-[22px]">{children}</p>,
          strong: ({ children }) => (
            <strong className="font-semibold text-fg">{children}</strong>
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-2 rounded-r-lg border-l-2 border-gold bg-gold-tint/45 px-3 py-2 text-[13px] text-fg">
              {children}
            </blockquote>
          ),
          ul: ({ children }) => (
            <ul className="list-disc space-y-1.5 pl-5 marker:text-champagne">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1.5 pl-5 marker:font-mono marker:text-xs marker:text-fg-2">
              {children}
            </ol>
          ),
          code: ({ className, children }) =>
            className ? (
              <code className="font-mono text-[12px]">{children}</code>
            ) : (
              <code className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[12px] text-fg">
                {children}
              </code>
            ),
          pre: ({ children }) => (
            <pre className="overflow-x-auto rounded-lg border border-line bg-canvas px-3 py-2.5 leading-5 text-fg">
              {children}
            </pre>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
function PassageExcerpt({
  passage,
  onCiteClick,
}: {
  passage: WorkspacePassage;
  onCiteClick: (pageNumber: number, snippet?: string) => void;
}) {
  const pct = Math.round(Math.max(0, Math.min(1, passage.relevanceScore)) * 100);
  const pageStart = Math.max(1, passage.source.page_start || 1);
  const label = formatCitationLabel(passage.source);

  return (
    <div className="rounded-r-lg border border-line border-l-2 border-l-gold bg-canvas/65 px-3 py-2.5 transition-colors hover:bg-gold-tint/35">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onCiteClick(pageStart, passage.text.slice(0, 140))}
          className="inline-flex min-w-0 items-center gap-1 truncate font-mono text-[11px] font-medium text-gold-ink hover:underline"
        >
          <BookOpen className="size-3 shrink-0" aria-hidden />
          <span className="truncate">{label}</span>
        </button>
        <span className="shrink-0 rounded-full border border-gold-line/80 bg-gold-tint px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular text-gold-ink">
          {pct}% match
        </span>
      </div>

      <p className="line-clamp-4 text-[12.5px] leading-[19px] text-fg/85">
        “{passage.text}”
      </p>

      {passage.visualAssets.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {passage.visualAssets.map((asset) => (
            <a
              key={asset.assetId}
              href={asset.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-2 rounded-md border border-line bg-surface p-1.5 text-left transition-colors hover:border-gold-line"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={asset.url}
                alt={asset.caption ?? `Extracted figure from Page ${asset.page}`}
                className="size-10 rounded object-cover ring-1 ring-line"
              />
              <div className="min-w-0 max-w-36 pr-1">
                <span className="flex items-center gap-1 font-mono text-[10px] text-fg-3">
                  <ImageIcon className="size-2.5" aria-hidden />
                  Fig · p.{asset.page}
                </span>
                <p className="truncate text-[11px] font-medium text-fg group-hover:text-gold-ink">
                  {asset.caption ?? "Extracted visual"}
                </p>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export function TutorMessageCard({
  message,
  isLatestAssistant,
  isSearching,
  canRetry,
  onRetry,
  onCiteClick,
  onFollowUpClick,
  onSaveSummary,
}: TutorMessageCardProps) {
  const [copied, setCopied] = useState(false);
  const [sourcesExpanded, setSourcesExpanded] = useState(false);

  const handleCopy = async () => {
    const passageText =
      message.passages && message.passages.length > 0
        ? "\n\n" +
          message.passages
            .map((p) => `[${formatCitationLabel(p.source)}] ${p.text}`)
            .join("\n\n")
        : "";
    try {
      await navigator.clipboard.writeText(`${message.content}${passageText}`);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  if (message.role === "user") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.25, 1, 0.5, 1] }}
        className="flex justify-end"
      >
        <div className="max-w-[88%] space-y-1.5 rounded-xl rounded-tr-sm bg-ink px-3.5 py-2.5 text-white shadow-xs">
          {message.quotedPassage && (
            <button
              type="button"
              onClick={() => onCiteClick(message.quotedPassage!.pageNumber, message.quotedPassage!.text)}
              className="flex w-full items-start gap-1.5 rounded-md border border-white/12 bg-white/8 px-2 py-1.5 text-left text-[11.5px] leading-4 text-side-text transition-colors hover:bg-white/12"
            >
              <Quote className="mt-0.5 size-3 shrink-0 text-gold" aria-hidden />
              <span className="line-clamp-2 flex-1">
                <span className="font-mono text-[10px] text-gold">p.{message.quotedPassage.pageNumber} · </span>
                {message.quotedPassage.text}
              </span>
            </button>
          )}
          <p className="text-[13.5px] leading-[20px] text-white">{message.content}</p>
          {message.scopedPage && (
            <div className="flex justify-end">
              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-gold">
                Scoped to Page {message.scopedPage}
              </span>
            </div>
          )}
        </div>
      </motion.div>
    );
  }

  const isError = message.mode === "error";
  const hasPassages = Boolean(message.passages && message.passages.length > 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.25, 1, 0.5, 1] }}
      className="space-y-2.5"
    >
      <div className="flex items-start gap-2.5">
        <div
          className={cn(
            "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border",
            isError
              ? "border-[#f0d3cf] bg-danger-bg text-danger-ink"
              : "border-gold-line bg-gold-tint text-gold-ink",
          )}
        >
          {isError ? (
            <AlertCircle className="size-3.5" aria-hidden />
          ) : (
            <Sparkles className="size-3.5 text-champagne" aria-hidden />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2.5">
          {/* Answer or status body */}
          <div
            className={cn(
              "rounded-xl border px-3.5 py-3 shadow-xs",
              isError
                ? "border-[#f0d3cf] bg-danger-bg/60 text-danger-ink"
                : "border-line bg-surface",
            )}
          >
            {isError ? (
              <div className="space-y-2">
                <p className="text-[13px] font-medium text-danger-ink">{message.content}</p>
                {isLatestAssistant && canRetry && (
                  <Button
                    size="xs"
                    variant="secondary"
                    onClick={onRetry}
                    disabled={isSearching}
                  >
                    <RefreshCw className="size-3" />
                    Retry query
                  </Button>
                )}
              </div>
            ) : (
              <FormattedContent content={message.content} />
            )}

            {/* Clickable Source Citation Chips */}
            {message.citations && message.citations.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line-subtle pt-2.5">
                {message.citations.map((cite) => (
                  <button
                    key={cite.id}
                    type="button"
                    onClick={() => onCiteClick(cite.pageStart, cite.snippet)}
                    className="group inline-flex items-center gap-1 rounded-full border border-gold-line bg-gold-tint/85 px-2.5 py-1 font-mono text-[11px] font-medium text-gold-ink transition-colors hover:bg-gold hover:text-ink"
                  >
                    <span>{cite.label}</span>
                    <ArrowUpRight className="size-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
                  </button>
                ))}
              </div>
            )}

            {/* Collapsible Sources & Retrieved Context (hidden by default for clean reading) */}
            {hasPassages && (
              <div className="mt-3 border-t border-line-subtle pt-2.5">
                <button
                  type="button"
                  aria-expanded={sourcesExpanded}
                  onClick={() => setSourcesExpanded((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-fg-2 transition-colors hover:bg-canvas hover:text-fg"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="size-3.5 text-champagne" aria-hidden />
                    <span>Sources &amp; Retrieved Context</span>
                    <span className="rounded-full bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-fg-3">
                      {message.passages!.length}
                    </span>
                  </span>
                  <ChevronDown
                    className={cn(
                      "size-3.5 text-fg-3 transition-transform duration-200",
                      sourcesExpanded && "rotate-180",
                    )}
                    aria-hidden
                  />
                </button>

                <AnimatePresence initial={false}>
                  {sourcesExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="mt-2 space-y-2">
                        {message.passages!.map((passage) => (
                          <PassageExcerpt
                            key={passage.chunkId}
                            passage={passage}
                            onCiteClick={onCiteClick}
                          />
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Response utility bar */}
            {!isError && (
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-line-subtle pt-2">
                <span className="font-mono text-[10px] text-fg-3">
                  Athenia AI · Grounded in your course
                </span>
                <div className="flex items-center gap-1">
                  {onSaveSummary && (
                    <button
                      type="button"
                      onClick={() => onSaveSummary(message)}
                      className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] font-medium text-fg-2 transition-colors hover:bg-gold-tint hover:text-gold-ink"
                    >
                      <BookMarked className="size-3" aria-hidden />
                      Save draft
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] font-medium text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
                  >
                    {copied ? (
                      <>
                        <Check className="size-3 text-success" aria-hidden />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="size-3" aria-hidden />
                        Copy
                      </>
                    )}
                  </button>
                  {isLatestAssistant && canRetry && (
                    <button
                      type="button"
                      onClick={onRetry}
                      disabled={isSearching}
                      className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] font-medium text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-40"
                    >
                      <RefreshCw className="size-3" aria-hidden />
                      Regenerate
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Follow-up suggestion chips */}
          {isLatestAssistant && message.followUps && message.followUps.length > 0 && !isSearching && (
            <div className="flex flex-wrap gap-1.5">
              {message.followUps.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onFollowUpClick(prompt)}
                  className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-left text-[12px] leading-4 text-fg-2 transition-colors hover:border-gold-line hover:bg-gold-tint/50 hover:text-fg"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
