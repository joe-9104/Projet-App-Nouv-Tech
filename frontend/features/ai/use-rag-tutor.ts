"use client";

import { useCallback, useState } from "react";
import { documentsApi } from "@/features/documents/documents.api";
import { ApiError } from "@/lib/api/errors";
import type { SearchVisualAsset } from "@/types/api";
import { generateDemoResponse } from "./demo-document";
import {
  formatCitationLabel,
  isDemoDocument,
  type QuickActionKind,
  type WorkspaceCitation,
  type WorkspaceMessage,
  type WorkspacePassage,
  type WorkspaceVisualAsset,
} from "./workspace-types";
import { api } from "@/lib/api/client";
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

function buildRagSummary(
  status: string | undefined,
  count: number,
  scopedPage: number | null | undefined,
): string {
  if (status === "not_indexed") {
    return "This document has not been indexed into searchable vector chunks yet. Index the extracted document below to enable semantic passage retrieval.";
  }
  if (status === "no_results") {
    return scopedPage
      ? `No indexed passages matched on Page ${scopedPage}. Try disabling "Scope to Page ${scopedPage}" to search across the entire document.`
      : "No indexed text chunks were found for this range in the document.";
  }
  if (status === "insufficient_results" || count === 0) {
    return scopedPage
      ? `No passages on Page ${scopedPage} cleared the semantic relevance threshold for this query. Try broadening your phrasing or searching all pages.`
      : "No passages cleared the semantic relevance threshold for this query. Try using specific terminology, theorem names, or symbols from the course.";
  }
  return `Retrieved ${count} grounded ${count === 1 ? "passage" : "passages"}${scopedPage ? ` scoped to Page ${scopedPage}` : " across your document"}, ranked by semantic cosine similarity.`;
}

function buildFollowUps(passages: WorkspacePassage[], scopedPage: number | null | undefined): string[] {
  const suggestions: string[] = [];
  const first = passages[0];
  if (first?.source.section_title) {
    suggestions.push(`Key definitions in ${first.source.section_title}`);
  }
  if (first) {
    const p = Math.max(1, first.source.page_start || 1);
    suggestions.push(`Core equations and assumptions on Page ${p}`);
  }
  if (scopedPage) {
    suggestions.push("Search across the full document without page filter");
  } else if (passages.length > 1) {
    const secondPage = Math.max(1, passages[1].source.page_start || 1);
    suggestions.push(`Related proofs and examples on Page ${secondPage}`);
  }
  return suggestions.slice(0, 3);
}

export interface SubmitTutorQueryInput {
  prompt: string;
  /** Underlying retrieval query sent to POST /api/documents/search/ (defaults to prompt + quotedPassage) */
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
  const [lastRequest, setLastRequest] = useState<SubmitTutorQueryInput | null>(null);
  const isDemo = isDemoDocument(documentId);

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

      const writeAssistant = (msg: WorkspaceMessage) => {
        if (input.replaceLast) replaceLastAssistant(msg);
        else appendMessage(msg);
      };

      try {
        if (isDemo) {
          // Brief deliberate cadence for natural interactive preview feel
          await new Promise((r) => setTimeout(r, 340));
          const generated = generateDemoResponse({
            prompt: cleanPrompt,
            actionKind: input.actionKind,
            scopedPage: input.scopedPage,
            quotedPassage: input.quotedPassage,
          });
          writeAssistant({
            id: `ast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            role: "assistant",
            createdAt: new Date().toISOString(),
            ...generated,
          });
          return;
        }

        // REAL BACKEND PATH: 100% live POST /api/documents/search/
        const effectiveQuery = (
          input.retrievalQuery ??
          (input.quotedPassage ? `${cleanPrompt}\n${input.quotedPassage.text.slice(0, 400)}` : cleanPrompt)
        ).trim();

        const pageRange =
          typeof input.scopedPage === "number" && input.scopedPage >= 1
            ? { start: input.scopedPage, end: input.scopedPage }
            : undefined;
        
        const isFreeQuestion = !input.actionKind || input.actionKind === "ask";
        if (isFreeQuestion) {
          try {
            const gen = await api.post<{
              status: string;
              content: {
                body: string;
                sources: {
                  tag: string;
                  passage_ref: string;
                  page_start: number | null;
                  page_end: number | null;
                  chapter: string | null;
                }[];
              } | null;
            }>("/generation/requests/", {
              kind: "explanation",
              query: input.quotedPassage
                ? `${cleanPrompt}\n\n${input.quotedPassage.text.slice(0, 1200)}`
                : cleanPrompt,
              scope: { document_ids: [documentId], ...(pageRange ? { page_range: pageRange } : {}) },
            });

            if (gen.status === "succeeded" && gen.content?.body) {
              const seen = new Set<string>();
              const citations: WorkspaceCitation[] = [];
              for (const s of gen.content.sources) {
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

              writeAssistant({
                id: `ast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                role: "assistant",
                mode: "rag",
                createdAt: new Date().toISOString(),
                content: gen.content.body,
                citations,
                scopedPage: input.scopedPage ?? null,
              });
              return;
            }
          } catch {
            // le LLM a échoué : on retombe sur la recherche de passages ci-dessous
          }
        }
        const response = await documentsApi.search({
          document_id: documentId,
          query: effectiveQuery,
          page_range: pageRange,
          top_k: 5,
        });

        const passages: WorkspacePassage[] = (response.results ?? []).map((chunk) => ({
          chunkId: chunk.chunk_id,
          text: chunk.text,
          relevanceScore: chunk.relevance_score,
          source: chunk.source,
          visualAssets: parseVisualAssets(documentId, chunk.visual_assets),
        }));

        const seenCitations = new Set<string>();
        const citations: WorkspaceCitation[] = [];
        for (const p of passages) {
          const label = formatCitationLabel(p.source);
          const key = `${p.source.page_start}-${p.source.page_end}-${p.source.section_title ?? ""}`;
          if (seenCitations.has(key)) continue;
          seenCitations.add(key);
          citations.push({
            id: `cite-${p.chunkId}`,
            label,
            pageStart: Math.max(1, p.source.page_start || 1),
            pageEnd: Math.max(1, p.source.page_end || p.source.page_start || 1),
            sectionTitle: p.source.section_title,
            snippet: p.text.slice(0, 180),
            chunkId: p.chunkId,
          });
        }

        writeAssistant({
          id: `ast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: "assistant",
          mode: "rag",
          createdAt: new Date().toISOString(),
          content: buildRagSummary(response.status, passages.length, input.scopedPage),
          passages,
          citations,
          searchStatus: response.status,
          scopedPage: input.scopedPage ?? null,
          followUps: passages.length > 0 ? buildFollowUps(passages, input.scopedPage) : undefined,
        });
      } catch (err) {
        // NEVER fake success or invent passages when the real API fails!
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Could not query document passages. Verify the backend server is reachable.";
        const status = err instanceof ApiError ? err.status : undefined;

        writeAssistant({
          id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: "assistant",
          mode: "error",
          createdAt: new Date().toISOString(),
          content: message,
          errorStatus: status,
        });
      } finally {
        setIsSearching(false);
      }
    },
    [appendMessage, documentId, isDemo, isSearching, replaceLastAssistant],
  );

  const retryLast = useCallback(() => {
    if (!lastRequest || isSearching) return;
    void submitQuery({ ...lastRequest, replaceLast: true });
  }, [isSearching, lastRequest, submitQuery]);

  return {
    isSearching,
    submitQuery,
    retryLast,
    canRetry: Boolean(lastRequest),
  };
}
