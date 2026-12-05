import type { SearchSource } from "@/types/api";

export const DEMO_DOCUMENT_ID = "demo-cs229" as const;

export function isDemoDocument(documentId: string | undefined | null): boolean {
  return documentId === DEMO_DOCUMENT_ID;
}

export type QuickActionKind = "explain" | "summarize" | "simplify" | "quiz" | "notes" | "ask";

export type HighlightColor = "gold" | "emerald" | "sky";

export interface DocumentHighlight {
  id: string;
  documentId: string;
  pageNumber: number;
  text: string;
  sectionTitle?: string | null;
  color: HighlightColor;
  createdAt: string;
}

export interface OutlineEntry {
  id: string;
  title: string;
  pageNumber: number;
  level: number;
}

export interface PdfSearchMatch {
  id: string;
  pageNumber: number;
  matchIndexOnPage: number;
  snippet: string;
}

export interface PdfViewerHandle {
  jumpToPage: (pageNumber: number, snippet?: string) => void;
  getCurrentPage: () => number;
  getTotalPages: () => number;
}

export interface WorkspaceVisualAsset {
  assetId: string;
  page: number;
  caption: string | null;
  url: string;
}

export interface WorkspacePassage {
  chunkId: string;
  text: string;
  relevanceScore: number;
  source: SearchSource;
  visualAssets: WorkspaceVisualAsset[];
}

export interface WorkspaceCitation {
  id: string;
  label: string;
  pageStart: number;
  pageEnd: number;
  sectionTitle: string | null;
  snippet: string;
  chunkId?: string;
}

export interface WorkspaceMessage {
  id: string;
  role: "user" | "assistant";
  createdAt: string;
  /** User prompt or quick-action prompt */
  content: string;
  actionKind?: QuickActionKind;
  quotedPassage?: {
    text: string;
    pageNumber: number;
  } | null;
  scopedPage?: number | null;
  /** How the assistant message was produced */
  mode?: "rag" | "demo" | "error";
  /** Retrieved verbatim chunks from POST /api/documents/search/ (or demo grounding) */
  passages?: WorkspacePassage[];
  citations?: WorkspaceCitation[];
  /** Search status returned by backend: undefined ("ok"), "not_indexed", "no_results", "insufficient_results" */
  searchStatus?: string;
  followUps?: string[];
  errorStatus?: number;
}

export interface TextSelectionPayload {
  text: string;
  pageNumber: number;
  rect: {
    top: number;
    left: number;
    width: number;
    height: number;
  };
}

/** Formats a source citation label such as "Source: §3.2 · Page 12" or "Source: Chapter 3 · Pages 12–13". */
export function formatCitationLabel(source: Pick<SearchSource, "page_start" | "page_end" | "section_title">): string {
  const start = Math.max(1, source.page_start || 1);
  const end = Math.max(start, source.page_end || start);
  const pagePart = start === end ? `Page ${start}` : `Pages ${start}–${end}`;
  const cleanSection = source.section_title?.trim();
  if (cleanSection) {
    const shortSection = cleanSection.length > 36 ? `${cleanSection.slice(0, 34).trimEnd()}…` : cleanSection;
    return `Source: ${shortSection} · ${pagePart}`;
  }
  return `Source: ${pagePart}`;
}
