import { api } from "@/lib/api/client";

export interface BackendRecommendation {
  concept_code: string | null;
  action: "diagnostic" | "collect_more_observations" | "revision" | "practice" | "advance";
  reason: string;
  mastery: number | null;
  confidence: string;
}

export interface BackendRecommendationsResponse {
  recommendations: BackendRecommendation[];
}

export const recommendationsApi = {
  available: true as const,

  list: () => api.get<BackendRecommendationsResponse>("/learning/recommendations/"),
};
