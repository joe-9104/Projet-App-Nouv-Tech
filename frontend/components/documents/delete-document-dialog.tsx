"use client";

import { useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { documentsApi } from "@/features/documents/documents.api";
import { NotIntegratedError } from "@/lib/api/errors";
import type { DocumentDto } from "@/types/api";

export function DeleteDocumentDialog({
  document,
  open,
  onOpenChange,
}: {
  document: DocumentDto | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!document) return null;

  async function handleConfirmDelete() {
    if (!document) return;
    setSubmitting(true);
    setErrorMessage(null);
    try {
      await documentsApi.remove(document.id);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof NotIntegratedError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(err instanceof Error ? err.message : "Document deletion could not be completed.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!submitting) {
          if (!next) setErrorMessage(null);
          onOpenChange(next);
        }
      }}
    >
      <DialogContent
        title="Delete document"
        description="Confirm removal of this PDF and its associated RAG index from your library."
        className="max-w-md"
      >
        <div className="mt-4 space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-line bg-canvas p-3.5">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger-ink" aria-hidden />
            <div className="min-w-0 text-[13px] leading-5">
              <p className="font-semibold text-fg">Target document</p>
              <p className="mt-0.5 truncate font-mono text-xs text-fg-2">{document.original_filename}</p>
              <p className="mt-1.5 text-xs text-fg-2">
                Once supported by the backend, deleting a document will remove its stored PDF, extracted figures, and pgvector chunks.
              </p>
            </div>
          </div>

          <Alert tone="warning" title="Backend endpoint pending (DELETE /api/documents/<uuid>/)">
            The Django <code className="font-mono">DocumentViewSet</code> is currently read-only. No document will be deleted until the backend exposes this endpoint.
          </Alert>

          {errorMessage && (
            <Alert tone="error" title="Deletion unavailable">
              {errorMessage}
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={submitting}
            onClick={handleConfirmDelete}
          >
            <Trash2 />
            Delete document
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

