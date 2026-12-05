import { api, apiBlob, apiUpload, buildUrl } from "@/lib/api/client";
import { NotIntegratedError } from "@/lib/api/errors";
import type { DocumentDto, IndexResponse, Paginated, SearchResponse } from "@/types/api";

export interface ListDocumentsParams {
  page?: number;
  pageSize?: number;
}

export const documentsApi = {
  /** GET /api/documents/?page=&page_size= */
  list: ({ page = 1, pageSize = 100 }: ListDocumentsParams = {}) =>
    api.get<Paginated<DocumentDto>>("/documents/", { params: { page, page_size: pageSize } }),

  /** GET /api/documents/<uuid>/ */
  get: (id: string) => api.get<DocumentDto>(`/documents/${id}/`),

  /** POST /api/documents/upload/ (multipart, field `file`, PDF ≤ 10 MB) */
  upload: (file: File, opts?: { onProgress?: (fraction: number) => void; signal?: AbortSignal }) => {
    const form = new FormData();
    form.append("file", file);
    return apiUpload<DocumentDto>("/documents/upload/", form, opts);
  },

  /** POST /api/documents/<uuid>/index/ — 409 when the document is not extracted yet. */
  index: (id: string) => api.post<IndexResponse>(`/documents/${id}/index/`),

  /** POST /api/documents/search/ — semantic retrieval over one owned document. */
  search: (input: { document_id: string; query: string; page_range?: { start?: number; end?: number }; top_k?: number }) =>
    api.post<SearchResponse>("/documents/search/", input),

  /** GET /api/documents/<uuid>/file/ — PDF bytes (served as attachment). */
  fileBytes: (id: string, signal?: AbortSignal) => apiBlob(`/documents/${id}/file/`, signal),

  /** Same-origin URL usable for a "Download" link. */
  fileUrl: (id: string) => buildUrl(`/documents/${id}/file/`),

  /** Same-origin URL of an extracted figure image. */
  assetUrl: (documentId: string, assetId: string) => buildUrl(`/documents/${documentId}/assets/${assetId}`),

  /**
   * INTEGRATION PLACEHOLDER — Document deletion (S3-02).
   * The Django DocumentViewSet is currently ReadOnlyModelViewSet and does not
   * expose DELETE /api/documents/<uuid>/.
   */
  deleteAvailable: false as const,
  async remove(_id: string): Promise<never> {
    throw new NotIntegratedError("Document deletion", "DELETE /api/documents/<uuid>/");
  },
};
