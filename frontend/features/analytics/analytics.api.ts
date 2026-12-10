import { api } from "@/lib/api/client";

export interface BackendConceptEstimate {
  concept_code: string;
  mastery: number | null;
  confidence: "none" | "low" | "medium" | "high";
  observations: number;
}

export interface BackendLearningProfileResponse {
  concepts: BackendConceptEstimate[];
}

export interface BackendLearningObservation {
  id: number;
  completed_at: string;
  document_id: string;
  activity_id: string;
  activity_title: string;
  attempt_id: string;
  question_id: number;
  question_text: string;
  concept_code: string;
  concept_name: string;
  is_correct: boolean;
  points_obtained: number;
  points_max: number;
  is_valid: boolean;
  mapping_confidence: "high" | "medium" | "low";
  used_in_mastery: boolean;
  mastery_weight: number;
  exclusion_reason: string | null;
}

export interface BackendObservationsResponse {
  observations: BackendLearningObservation[];
}

export const analyticsApi = {
  available: true as const,

  profile: () => api.get<BackendLearningProfileResponse>("/learning/profile/"),

  observations: (params?: { concept?: string; attempt_id?: string; usable?: boolean }) => {
    const search = new URLSearchParams();
    if (params?.concept) search.set("concept", params.concept);
    if (params?.attempt_id) search.set("attempt_id", params.attempt_id);
    if (params?.usable !== undefined) search.set("usable", String(params.usable));
    const qs = search.toString();
    return api.get<BackendObservationsResponse>(
      qs ? `/learning/observations/?${qs}` : "/learning/observations/",
    );
  },
};
