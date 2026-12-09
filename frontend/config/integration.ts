/**
 * Registry of what the real backend supports today.
 *
 * `live`    – wired to a real Django endpoint.
 * `preview` – NO backend endpoint exists. The UI renders clearly-labelled
 *             preview data from /mocks and never pretends an action succeeded.
 *
 * Update an entry (and the matching *.api.ts module) once your teammates ship
 * the endpoint. docs/INTEGRATION.md is generated from the same knowledge.
 */
export type IntegrationStatus = "live" | "preview";

export interface IntegrationEntry {
  status: IntegrationStatus;
  label: string;
  /** Endpoint(s) in use (live) or required (preview). */
  endpoints: string[];
  note?: string;
}

export const INTEGRATION = {
  auth: {
    status: "live",
    label: "Authentication",
    endpoints: ["POST /api/auth/register/", "POST /api/auth/login/", "POST /api/auth/logout/", "GET /api/auth/me/", "GET /api/auth/csrf/", "POST /api/auth/google/"],
    note: "Django session cookie + CSRF token. No JWT / refresh tokens exist.",
  },
  documents: {
    status: "live",
    label: "Documents",
    endpoints: ["GET /api/documents/", "GET /api/documents/<id>/", "POST /api/documents/upload/", "GET /api/documents/<id>/file/", "POST /api/documents/<id>/index/"],
  },
  documentSearch: {
    status: "live",
    label: "Document search (RAG retrieval)",
    endpoints: ["POST /api/documents/search/"],
    note: "Returns ranked passages with page + section. It does not generate an answer.",
  },
  courses: {
    status: "preview",
    label: "Courses",
    endpoints: ["GET/POST /api/courses/", "PATCH /api/documents/<id>/ (course assignment)"],
  },
  aiChat: {
    status: "preview",
    label: "AI tutor answers",
    endpoints: ["POST /api/ai/chat/ (grounded answer + citations)", "GET /api/ai/conversations/"],
    note: "Passages shown in the workspace are real retrieval results; generated answers are not available yet.",
  },
  quizzes: {
    status: "live",
    label: "Quizzes",
    endpoints: [
      "POST /api/quizzes/generate/",
      "POST /api/quizzes/<id>/questions/<qid>/check/",
      "POST /api/quizzes/<id>/submit/",
      "GET /api/quizzes/history/",
    ],
    note: "Generation, instant check and grading are live for uploaded PDFs. Course demo lectures and the history page still use local preview data.",
  },
  analytics: {
    status: "preview",
    label: "Learning analytics & learner model",
    endpoints: ["GET /api/analytics/concepts/", "GET /api/analytics/mastery-history/", "GET /api/analytics/knowledge-graph/"],
  },
  recommendations: {
    status: "preview",
    label: "Study plan & recommendations",
    endpoints: ["GET /api/recommendations/"],
  },
  passwordReset: {
    status: "preview",
    label: "Password recovery",
    endpoints: ["POST /api/auth/password-reset/", "POST /api/auth/password-reset/confirm/"],
    note: "Not implemented in the backend. The screens exist but submission is disabled.",
  },
  profile: {
    status: "preview",
    label: "Profile & settings persistence",
    endpoints: ["PATCH /api/auth/me/", "POST /api/auth/password/change/", "GET/PATCH /api/settings/"],
    note: "GET /api/auth/me/ is read-only (id, email, first/last name).",
  },
  gamification: {
    status: "preview",
    label: "Gamification, XP, streaks & companion",
    endpoints: ["GET /api/gamification/summary/", "POST /api/gamification/companion/act/", "GET /api/gamification/badges/"],
    note: "System C gamification rules and companion state are not yet exposed by Django.",
  },
  notifications: {
    status: "preview",
    label: "Notifications center",
    endpoints: ["GET /api/notifications/", "PATCH /api/notifications/<id>/read/", "POST /api/notifications/mark-all-read/"],
    note: "Read/unread interactions below apply only to local preview notifications.",
  },
  evaluationHistory: {
    status: "preview",
    label: "Evaluation history",
    endpoints: ["GET /api/quizzes/history/", "GET /api/quizzes/attempts/<id>/"],
    note: "Locally completed preview quizzes appear here; server-side attempt history is pending.",
  },
  documentDelete: {
    status: "preview",
    label: "Document deletion",
    endpoints: ["DELETE /api/documents/<uuid>/"],
    note: "Backend DocumentViewSet is currently ReadOnlyModelViewSet.",
  },
  summaries: {
    status: "preview",
    label: "Saved course summaries",
    endpoints: ["GET /api/summaries/", "POST /api/summaries/", "DELETE /api/summaries/<id>/"],
    note: "Summaries saved now are stored as browser-local drafts, not persisted on the server.",
  },
} as const satisfies Record<string, IntegrationEntry>;

export type IntegrationKey = keyof typeof INTEGRATION;
