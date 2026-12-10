"use client";

import { useCallback, useState } from "react";
import { documentsApi } from "@/features/documents/documents.api";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type { SearchVisualAsset } from "@/types/api";
import {
  formatCitationLabel,
  type QuickActionKind,
  type WorkspaceCitation,
  type WorkspaceMessage,
  type WorkspacePassage,
  type WorkspaceVisualAsset,
} from "./workspace-types";

export type TutorLoadingStage = "understanding" | "generating" | null;

interface GenerationRequestResponse {
  id: string;
  kind: "summary" | "explanation";
  query: string;
  status: string;
  retrieval_status: string | null;
  attempts: number;
  content: {
    title?: string;
    body: string;
    sources: Array<{
      tag: string;
      passage_ref: string;
      document_id?: string | null;
      page_start: number | null;
      page_end: number | null;
      chapter: string | null;
    }>;
  } | null;
}

function parseVisualAssets(documentId: string, rawAssets: SearchVisualAsset[] | undefined): WorkspaceVisualAsset[] {
  if (!Array.isArray(rawAssets)) return [];
  const list: WorkspaceVisualAsset[] = [];
  for (const raw of rawAssets) {
    const assetId = typeof raw.asset_id === "string" ? raw.asset_id : typeof raw.id === "string" ? raw.id : null;
    if (!assetId) continue;
    const page = typeof raw.page === "number" ? Math.max(1, raw.page) : 1;
    const caption = typeof raw.caption === "string" && raw.caption.trim() ? raw.caption.trim() : null;
    list.push({
      assetId,
      page,
      caption,
      url: documentsApi.assetUrl(documentId, assetId),
    });
  }
  return list;
}

function resolveGenerationKind(prompt: string, actionKind?: QuickActionKind): "summary" | "explanation" {
  if (actionKind === "summarize" || actionKind === "notes") return "summary";
  if (/\b(summar|résum|resum|fiche|takeaway|overview|recap|synthes)/i.test(prompt)) {
    return "summary";
  }
  return "explanation";
}

function buildFollowUps(passages: WorkspacePassage[], scopedPage: number | null | undefined): string[] {
  const suggestions: string[] = [];
  const first = passages[0];
  if (first?.source.section_title) {
    suggestions.push(`Explain the key concepts in ${first.source.section_title}`);
  }
  suggestions.push("Summarize the main takeaways of this course");
  if (scopedPage) {
    suggestions.push("Explain the full document without page filter");
  } else {
    suggestions.push("Explain the main definitions in simpler words");
  }
  return suggestions.slice(0, 3);
}

export interface SubmitTutorQueryInput {
  prompt: string;
  retrievalQuery?: string;
  actionKind?: QuickActionKind;
  scopedPage?: number | null;
  quotedPassage?: { text: string; pageNumber: number } | null;
  replaceLast?: boolean;
}

export function useRagTutor({
  documentId,
  appendMessage,
  replaceLastAssistant,
}: {
  documentId: string;
  appendMessage: (msg: WorkspaceMessage) => void;
  replaceLastAssistant: (msg: WorkspaceMessage) => void;
}) {
  const [isSearching, setIsSearching] = useState(false);
  const [loadingStage, setLoadingStage] = useState<TutorLoadingStage>(null);
  const [lastRequest, setLastRequest] = useState<SubmitTutorQueryInput | null>(null);

  const submitQuery = useCallback(
    async (input: SubmitTutorQueryInput) => {
      const cleanPrompt = input.prompt.trim();
      if (!cleanPrompt || isSearching) return;

      setLastRequest(input);

      if (!input.replaceLast) {
        const userMessage: WorkspaceMessage = {
          id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: "user",
          createdAt: new Date().toISOString(),
          content: cleanPrompt,
          actionKind: input.actionKind,
          quotedPassage: input.quotedPassage ?? null,
          scopedPage: input.scopedPage ?? null,
        };
        appendMessage(userMessage);
      }

      setIsSearching(true);
      setLoadingStage("understanding");

      const stageTimer = window.setTimeout(() => {
        setLoadingStage("generating");
      }, 900);

      const writeAssistant = (msg: WorkspaceMessage) => {
        if (input.replaceLast) replaceLastAssistant(msg);
        else appendMessage(msg);
      };

      try {
        const pageRange =
          typeof input.scopedPage === "number" && input.scopedPage >= 1
            ? { start: input.scopedPage, end: input.scopedPage }
            : undefined;

        const generationKind = resolveGenerationKind(cleanPrompt, input.actionKind);
        const generationQuery = input.quotedPassage
          ? `${cleanPrompt}\n\nQuoted passage (Page ${input.quotedPassage.pageNumber}):\n${input.quotedPassage.text.slice(0, 1200)}`
          : cleanPrompt;

        const searchQuery = (
          input.retrievalQuery ??
          (input.quotedPassage ? `${cleanPrompt}\n${input.quotedPassage.text.slice(0, 400)}` : cleanPrompt)
        ).trim();

        // Run real LLM generation + RAG context retrieval in parallel so the student gets
        // a synthesized AI answer AND collapsible source transparency.
        const [genResult, searchResult] = await Promise.allSettled([
          api.post<GenerationRequestResponse>("/generation/requests/", {
            kind: generationKind,
            query: generationQuery,
            scope: {
              document_ids: [documentId],
              ...(pageRange ? { page_range: pageRange } : {}),
            },
          }),
          documentsApi.search({
            document_id: documentId,
            query: searchQuery,
            page_range: pageRange,
            top_k: 5,
          }),
        ]);

        const passages: WorkspacePassage[] =
          searchResult.status === "fulfilled"
            ? (searchResult.value.results ?? []).map((chunk) => ({
                chunkId: chunk.chunk_id,
                text: chunk.text,
                relevanceScore: chunk.relevance_score,
                source: chunk.source,
                visualAssets: parseVisualAssets(documentId, chunk.visual_assets),
              }))
            : [];

        const searchStatus = searchResult.status === "fulfilled" ? searchResult.value.status : undefined;

        if (genResult.status === "fulfilled") {
          const gen = genResult.value;

          if (gen.status === "succeeded" && gen.content?.body) {
            const seen = new Set<string>();
            const citations: WorkspaceCitation[] = [];

            for (const s of gen.content.sources ?? []) {
              const pageStart = Math.max(1, s.page_start ?? 1);
              const pageEnd = Math.max(pageStart, s.page_end ?? pageStart);
              const key = `${pageStart}-${pageEnd}-${s.chapter ?? ""}`;
              if (seen.has(key)) continue;
              seen.add(key);
              citations.push({
                id: `cite-${s.tag}-${s.passage_ref}`,
                label: formatCitationLabel({ page_start: pageStart, page_end: pageEnd, section_title: s.chapter }),
                pageStart,
                pageEnd,
                sectionTitle: s.chapter,
                snippet: "",
              });
            }

            // Fallback to passage citations if generation sources were empty
            if (citations.length === 0) {
              for (const p of passages) {
                const pageStart = Math.max(1, p.source.page_start || 1);
                const pageEnd = Math.max(pageStart, p.source.page_end || pageStart);
                const key = `${pageStart}-${pageEnd}-${p.source.section_title ?? ""}`;
                if (seen.has(key)) continue;
                seen.add(key);
                citations.push({
                  id: `cite-${p.chunkId}`,
                  label: formatCitationLabel(p.source),
                  pageStart,
                  pageEnd,
                  sectionTitle: p.source.section_title,
                  snippet: p.text.slice(0, 180),
                  chunkId: p.chunkId,
                });
              }
            }

            const titleLine =
              gen.content.title && !gen.content.body.trimStart().startsWith("#")
                ? `## ${gen.content.title.trim()}\n\n`
                : "";

            writeAssistant({
              id: `ast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              role: "assistant",
              mode: "rag",
              createdAt: new Date().toISOString(),
              content: `${titleLine}${gen.content.body.trim()}`,
              passages,
              citations,
              searchStatus,
              scopedPage: input.scopedPage ?? null,
              followUps: passages.length > 0 ? buildFollowUps(passages, input.scopedPage) : undefined,
            });
            return;
          }

          // Honest insufficient-evidence handling (never invent answers)
          if (
            gen.status === "insufficient_context" ||
            gen.retrieval_status === "empty" ||
            gen.retrieval_status === "insufficient" ||
            searchStatus === "no_results" ||
            searchStatus === "insufficient_results"
          ) {
            writeAssistant({
              id: `ast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              role: "assistant",
              mode: "rag",
              createdAt: new Date().toISOString(),
              content: input.scopedPage
                ? `Page ${input.scopedPage} does not contain enough relevant information to answer this question accurately. Try turning off the page filter to search across the entire course.`
                : "This document does not contain enough information matching that specific question. Try asking about a concept, definition, or chapter covered in your PDF (for example, \"Summarize the main ideas of this course\").",
              passages,
              citations: [],
              searchStatus: gen.retrieval_status ?? searchStatus,
              scopedPage: input.scopedPage ?? null,
              followUps: [
                "Summarize the main ideas of this course",
                "What are the key definitions in this document?",
              ],
            });
            return;
          }
        }

        // Real error path if AI generation failed
        const genErr = genResult.status === "rejected" ? genResult.reason : null;
        const message =
          genErr instanceof ApiError
            ? genErr.message
            : "Athenia AI could not generate an answer right now. Please try again in a moment.";
        const status = genErr instanceof ApiError ? genErr.status : undefined;

        writeAssistant({
          id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: "assistant",
          mode: "error",
          createdAt: new Date().toISOString(),
          content: message,
          passages,
          errorStatus: status,
        });
      } finally {
        window.clearTimeout(stageTimer);
        setIsSearching(false);
        setLoadingStage(null);
      }
    },
    [appendMessage, documentId, isSearching, replaceLastAssistant],
  );

  const retryLast = useCallback(() => {
    if (!lastRequest || isSearching) return;
    void submitQuery({ ...lastRequest, replaceLast: true });
  }, [isSearching, lastRequest, submitQuery]);

  return {
    isSearching,
    loadingStage,
    submitQuery,
    retryLast,
    canRetry: Boolean(lastRequest),
  };
}
