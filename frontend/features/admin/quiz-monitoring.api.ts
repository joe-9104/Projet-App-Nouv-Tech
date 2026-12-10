import { api } from "@/lib/api/client";
import type { Paginated } from "@/types/api";

export interface AdminQuizListItem {
  id: string;
  title: string;
  student: {
    id: number;
    email: string;
    name: string;
  };
  course_key: string;
  mode: "initial" | "adaptive";
  difficulty: string;
  activity_status: "draft" | "published";
  status: "draft" | "published" | "in_progress" | "submitted" | "corrected";
  created_at: string;
  submitted_at: string | null;
  score: number | null;
  max_score: number | null;
  score_percent: number | null;
  question_count: number;
  attempt_count: number;
  latest_attempt_id: string | null;
  problem_count: number;
}

export interface AdminQuizQuestionDetail {
  id: number;
  position: number;
  text: string;
  question_type: "single" | "multiple";
  format: string;
  difficulty: string;
  choices: {
    id: number;
    position: number;
    text: string;
    is_correct: boolean;
  }[];
  latest_attempt_result: {
    is_correct: boolean;
    points_awarded: number;
  } | null;
  b_data: {
    concept_label: string;
    concept_id: string | null;
  };
  c_data: {
    resolution_state: "associated" | "ambiguous" | "pending_proposal" | "rejected" | "unlinked";
    associations: {
      id: number;
      concept_id: number;
      concept_code: string;
      concept_name: string;
      mapping_confidence: "high" | "medium" | "low";
      source: "llm" | "manual";
    }[];
    proposals: {
      id: number;
      candidate_label: string;
      normalized_code: string;
      reason_type: "unknown" | "ambiguous";
      status: "pending" | "approved" | "rejected";
      ambiguous_candidates: string[];
    }[];
    observations: {
      id: number;
      attempt_id: string;
      concept_code: string;
      is_correct: boolean;
      is_valid: boolean;
      mapping_confidence: "high" | "medium" | "low";
    }[];
  };
  problems: string[];
}

export interface AdminQuizDetail {
  id: string;
  title: string;
  student: {
    id: number;
    email: string;
    name: string;
  };
  course_key: string;
  mode: string;
  difficulty: string;
  status: string;
  created_at: string;
  submitted_at: string | null;
  score: number | null;
  max_score: number | null;
  score_percent: number | null;
  questions: AdminQuizQuestionDetail[];
}

export interface ListAdminQuizzesParams {
  search?: string;
  course_key?: string;
  status?: string;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export const quizMonitoringApi = {
  list: (params?: ListAdminQuizzesParams) => {
    const sp = new URLSearchParams();
    if (params?.search?.trim()) sp.set("search", params.search.trim());
    if (params?.course_key?.trim()) sp.set("course_key", params.course_key.trim());
    if (params?.status && params.status !== "all") sp.set("status", params.status);
    if (params?.ordering) sp.set("ordering", params.ordering);
    if (params?.page) sp.set("page", String(params.page));
    if (params?.page_size) sp.set("page_size", String(params.page_size));
    const qs = sp.toString();
    return api.get<Paginated<AdminQuizListItem>>(
      qs ? `/learning/admin/quizzes/?${qs}` : "/learning/admin/quizzes/",
    );
  },

  detail: (quizId: string) =>
    api.get<AdminQuizDetail>(`/learning/admin/quizzes/${quizId}/`),
};
