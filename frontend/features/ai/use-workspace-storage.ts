"use client";

import { useCallback, useEffect, useState } from "react";
import { INITIAL_DEMO_MESSAGES } from "./demo-document";
import {
  isDemoDocument,
  type DocumentHighlight,
  type HighlightColor,
  type WorkspaceMessage,
} from "./workspace-types";

const highlightKey = (documentId: string) => `athenia.workspace.highlights.${documentId}`;
const chatKey = (documentId: string) => `athenia.workspace.chat.${documentId}`;

export function useDocumentHighlights(documentId: string) {
  const [highlights, setHighlights] = useState<DocumentHighlight[]>([]);

  useEffect(() => {
    if (typeof window === "undefined" || !documentId) return;
    try {
      const raw = window.localStorage.getItem(highlightKey(documentId));
      if (raw) {
        const parsed = JSON.parse(raw) as DocumentHighlight[];
        if (Array.isArray(parsed)) {
          setHighlights(parsed);
          return;
        }
      }
      // Provide one helpful initial highlight on the interactive demo if none saved yet
      if (isDemoDocument(documentId)) {
        const seeded: DocumentHighlight[] = [
          {
            id: "demo-hl-p12",
            documentId,
            pageNumber: 12,
            sectionTitle: "§3.2 Jacobian Products & Numerical Stability",
            text: "When the largest singular value of each layer Jacobian σ_max(J_l) < 1 across many layers, the norm of the backpropagated gradient decays exponentially with depth—causing early-layer parameters to stall during stochastic gradient descent.",
            color: "gold",
            createdAt: new Date().toISOString(),
          },
        ];
        setHighlights(seeded);
        window.localStorage.setItem(highlightKey(documentId), JSON.stringify(seeded));
      } else {
        setHighlights([]);
      }
    } catch {
      setHighlights([]);
    }
  }, [documentId]);

  const persist = useCallback(
    (next: DocumentHighlight[]) => {
      setHighlights(next);
      if (typeof window !== "undefined" && documentId) {
        try {
          window.localStorage.setItem(highlightKey(documentId), JSON.stringify(next));
        } catch {
          // Ignore quota errors cleanly
        }
      }
    },
    [documentId],
  );

  const addHighlight = useCallback(
    (input: { pageNumber: number; text: string; sectionTitle?: string | null; color?: HighlightColor }) => {
      const cleaned = input.text.replace(/\s+/g, " ").trim();
      if (!cleaned) return null;
      const item: DocumentHighlight = {
        id: `hl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        documentId,
        pageNumber: input.pageNumber,
        text: cleaned,
        sectionTitle: input.sectionTitle ?? null,
        color: input.color ?? "gold",
        createdAt: new Date().toISOString(),
      };
      setHighlights((prev) => {
        const deduped = prev.filter((h) => !(h.pageNumber === item.pageNumber && h.text === item.text));
        const next = [item, ...deduped];
        if (typeof window !== "undefined" && documentId) {
          try {
            window.localStorage.setItem(highlightKey(documentId), JSON.stringify(next));
          } catch {
            // Ignore quota errors
          }
        }
        return next;
      });
      return item;
    },
    [documentId],
  );

  const removeHighlight = useCallback(
    (id: string) => {
      setHighlights((prev) => {
        const next = prev.filter((h) => h.id !== id);
        if (typeof window !== "undefined" && documentId) {
          try {
            window.localStorage.setItem(highlightKey(documentId), JSON.stringify(next));
          } catch {
            // Ignore
          }
        }
        return next;
      });
    },
    [documentId],
  );

  const clearHighlights = useCallback(() => {
    persist([]);
  }, [persist]);

  return { highlights, addHighlight, removeHighlight, clearHighlights };
}

export function useWorkspaceConversation(documentId: string) {
  const isDemo = isDemoDocument(documentId);
  const [messages, setMessages] = useState<WorkspaceMessage[]>([]);

  useEffect(() => {
    if (typeof window === "undefined" || !documentId) return;
    try {
      const raw = window.sessionStorage.getItem(chatKey(documentId));
      if (raw) {
        const parsed = JSON.parse(raw) as WorkspaceMessage[];
        if (Array.isArray(parsed)) {
          setMessages(parsed);
          return;
        }
      }
      if (isDemo) {
        setMessages(INITIAL_DEMO_MESSAGES);
      } else {
        setMessages([]);
      }
    } catch {
      setMessages(isDemo ? INITIAL_DEMO_MESSAGES : []);
    }
  }, [documentId, isDemo]);

  const appendMessage = useCallback(
    (msg: WorkspaceMessage) => {
      setMessages((prev) => {
        const next = [...prev, msg];
        if (typeof window !== "undefined" && documentId) {
          try {
            window.sessionStorage.setItem(chatKey(documentId), JSON.stringify(next));
          } catch {
            // Ignore storage quota
          }
        }
        return next;
      });
    },
    [documentId],
  );

  const replaceLastAssistant = useCallback(
    (msg: WorkspaceMessage) => {
      setMessages((prev) => {
        const copy = [...prev];
        for (let i = copy.length - 1; i >= 0; i--) {
          if (copy[i].role === "assistant") {
            copy[i] = msg;
            break;
          }
        }
        if (typeof window !== "undefined" && documentId) {
          try {
            window.sessionStorage.setItem(chatKey(documentId), JSON.stringify(copy));
          } catch {
            // Ignore
          }
        }
        return copy;
      });
    },
    [documentId],
  );

  const clearConversation = useCallback(() => {
    setMessages([]);
    if (typeof window !== "undefined" && documentId) {
      try {
        window.sessionStorage.setItem(chatKey(documentId), JSON.stringify([]));
      } catch {
        // Ignore
      }
    }
  }, [documentId]);

  return {
    messages,
    appendMessage,
    replaceLastAssistant,
    clearConversation,
  };
}
