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

export const analyticsApi = {
  available: true as const,

  profile: () => api.get<BackendLearningProfileResponse>("/learning/profile/"),
};
