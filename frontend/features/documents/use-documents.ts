"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { documentsApi } from "./documents.api";
import type { DocumentDto, Paginated } from "@/types/api";

export const documentKeys = {
  all: ["documents"] as const,
  list: () => [...documentKeys.all, "list"] as const,
  detail: (id: string) => [...documentKeys.all, "detail", id] as const,
};

const BUSY = new Set(["pending", "processing"]);

export function isBusy(doc: DocumentDto) {
  return BUSY.has(doc.status);
}

/** All of the user's documents (up to 100). Polls while any document is still being processed. */
export function useDocuments() {
  return useQuery({
    queryKey: documentKeys.list(),
    queryFn: () => documentsApi.list({ pageSize: 100 }),
    refetchInterval: (q) => (q.state.data?.results.some(isBusy) ? 4000 : false),
  });
}

export function useDocument(id: string | undefined) {
  return useQuery({
    queryKey: documentKeys.detail(id ?? ""),
    queryFn: () => documentsApi.get(id as string),
    enabled: Boolean(id),
    refetchInterval: (q) => (q.state.data && isBusy(q.state.data) ? 4000 : false),
  });
}

export function useUploadDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ file, onProgress, signal }: { file: File; onProgress?: (f: number) => void; signal?: AbortSignal }) =>
      documentsApi.upload(file, { onProgress, signal }),
    onSuccess: (doc) => {
      // Show the new document immediately, then let polling take over.
      qc.setQueryData<Paginated<DocumentDto>>(documentKeys.list(), (old) =>
        old ? { ...old, count: old.count + 1, results: [doc, ...old.results] } : old,
      );
      qc.invalidateQueries({ queryKey: documentKeys.all });
    },
  });
}

export function useIndexDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => documentsApi.index(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: documentKeys.all }),
  });
}
