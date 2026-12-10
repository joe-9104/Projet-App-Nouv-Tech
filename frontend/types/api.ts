/** Types mirroring the REAL Django API contract (see AUTH_API.md and the Django serializers). */

export interface User {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  is_staff?: boolean;
  is_superuser?: boolean;
}

export interface UserResponse {
  user: User;
}

/** Backend `Document.Status`. The API exposes only these four values. */
export type BackendDocumentStatus = "pending" | "processing" | "ready" | "error";

export interface DocumentDto {
  id: string;
  original_filename: string;
  status: BackendDocumentStatus;
  created_at: string;
  updated_at: string;
}

/** DRF PageNumberPagination (page_size 10, `page_size` query param up to 100). */
export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface SearchSource {
  page_start: number;
  page_end: number;
  section_title: string | null;
  block_ids: string[];
}

export interface SearchVisualAsset {
  [key: string]: unknown;
}

export interface SearchResult {
  chunk_id: string;
  text: string;
  relevance_score: number;
  source: SearchSource;
  visual_assets: SearchVisualAsset[];
}

export interface SearchResponse {
  document_id: string;
  results: SearchResult[];
  /** Present when the search could not run normally (e.g. document not indexed). */
  status?: string;
}

export interface IndexResponse {
  document_id: string;
  generation: string;
  chunk_count: number;
}
