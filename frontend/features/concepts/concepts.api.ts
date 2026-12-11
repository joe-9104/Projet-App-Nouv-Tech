import { api } from "@/lib/api/client";
import type { BackendLearningObservation } from "@/features/analytics/analytics.api";
import type { Paginated } from "@/types/api";

export interface BackendConcept {
  id: number;
  code: string;
  nom: string;
  description: string;
  aliases: string[];
  question_count: number;
  observation_count?: number;
  created_at: string;
  updated_at: string;
}

export interface ListConceptsParams {
  search?: string;
  page?: number;
  page_size?: number;
  ordering?: string;
  has_questions?: "all" | "true" | "false";
  has_aliases?: "all" | "true" | "false";
  created_after?: string;
  created_before?: string;
}

export interface BackendConceptSummary {
  id: number;
  code: string;
  nom: string;
}

export interface BackendConceptProposal {
  id: number;
  candidate_label: string;
  normalized_code: string;
  reason_type: "unknown" | "ambiguous";
  status: "pending" | "approved" | "rejected";
  ambiguous_candidates: string[];
  candidate_concepts: BackendConceptSummary[];
  question: {
    id: number;
    text: string;
    concept_label: string;
    activity_id: string;
  };
  resolved_concept: BackendConceptSummary | null;
  created_at: string;
  updated_at: string;
}

export interface BackendQuestionConcept {
  id: number;
  question: {
    id: number;
    text: string;
    concept_label: string;
    activity_id: string;
    activity_title: string;
  };
  concept: BackendConceptSummary;
  source: "manual" | "llm";
  mapping_confidence: "high" | "medium" | "low";
  created_at: string;
}

export interface RejectedObservationItem extends BackendLearningObservation {
  student_id?: number;
  source_system?: string;
}

export const conceptsApi = {
  listConcepts: (params?: ListConceptsParams) => {
    const sp = new URLSearchParams();
    if (params?.search?.trim()) sp.set("search", params.search.trim());
    if (params?.page) sp.set("page", String(params.page));
    if (params?.page_size) sp.set("page_size", String(params.page_size));
    if (params?.ordering) sp.set("ordering", params.ordering);
    if (params?.has_questions && params.has_questions !== "all") {
      sp.set("has_questions", params.has_questions);
    }
    if (params?.has_aliases && params.has_aliases !== "all") {
      sp.set("has_aliases", params.has_aliases);
    }
    if (params?.created_after) {
      sp.set("created_after", params.created_after);
    }
    if (params?.created_before) {
      sp.set("created_before", params.created_before);
    }
    const qs = sp.toString();
    return api.get<Paginated<BackendConcept>>(
      qs ? `/learning/concepts/?${qs}` : "/learning/concepts/",
    );
  },

  createConcept: (input: { code: string; nom: string; description?: string; aliases?: string[] }) =>
    api.post<BackendConcept>("/learning/concepts/", input),

  updateConcept: (
    id: number,
    input: Partial<{ code: string; nom: string; description: string; aliases: string[] }>,
  ) => api.patch<BackendConcept>(`/learning/concepts/${id}/`, input),

  deleteConcept: (id: number, force = false) =>
    api.delete<void>(force ? `/learning/concepts/${id}/?force=true` : `/learning/concepts/${id}/`),

  listProposals: (status?: string) =>
    api.get<{ proposals: BackendConceptProposal[] }>(
      status ? `/learning/proposals/?status=${encodeURIComponent(status)}` : "/learning/proposals/",
    ),

  approveExistingProposal: (
    id: number,
    input: { concept_id: number; mapping_confidence?: "high" | "medium" | "low" },
  ) => api.post<{ proposal: BackendConceptProposal }>(`/learning/proposals/${id}/approve-existing/`, input),

  createConceptFromProposal: (
    id: number,
    input?: { code?: string; nom?: string; description?: string },
  ) => api.post<{ proposal: BackendConceptProposal }>(`/learning/proposals/${id}/create-concept/`, input ?? {}),

  rejectProposal: (id: number) =>
    api.post<{ proposal: BackendConceptProposal }>(`/learning/proposals/${id}/reject/`),

  listQuestionConcepts: (params?: { q?: string; confidence?: string; source?: string }) => {
    const sp = new URLSearchParams();
    if (params?.q?.trim()) sp.set("q", params.q.trim());
    if (params?.confidence && params.confidence !== "all") sp.set("confidence", params.confidence);
    if (params?.source && params.source !== "all") sp.set("source", params.source);
    const qs = sp.toString();
    return api.get<{ question_concepts: BackendQuestionConcept[] }>(
      qs ? `/learning/question-concepts/?${qs}` : "/learning/question-concepts/",
    );
  },

  updateQuestionConcept: (
    id: number,
    input: { concept_id?: number; mapping_confidence?: "high" | "medium" | "low"; source?: "manual" | "llm" },
  ) => api.patch<BackendQuestionConcept>(`/learning/question-concepts/${id}/`, input),

  listRejectedObservations: () =>
    api.get<{ rejected_observations: RejectedObservationItem[] }>("/learning/admin/rejected-observations/"),
};
