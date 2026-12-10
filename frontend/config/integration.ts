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
    endpoints: ["GET /api/quizzes/", "POST /api/quizzes/generate/", "POST /api/quizzes/<id>/submit/", "GET /api/quizzes/attempts/<id>/"],
  },
  analytics: {
    status: "live",
    label: "Learning analytics & learner model",
    endpoints: ["GET /api/learning/profile/", "GET /api/learning/observations/"],
    note: "Displays real concept mastery, confidence weights, and detailed observation history from System C.",
  },
  concepts: {
    status: "live",
    label: "Concept catalog & moderation",
    endpoints: [
      "GET/POST /api/learning/concepts/",
      "GET /api/learning/proposals/",
      "GET/PATCH /api/learning/question-concepts/",
    ],
    note: "Concept catalog browsing for students; creation, proposal moderation, and mapping inspection for staff.",
  },
  recommendations: {
    status: "live",
    label: "Study plan & recommendations",
    endpoints: ["GET /api/learning/recommendations/"],
    note: "Displays real System C recommendations for the authenticated user.",
  },
  passwordReset: {
    status: "live",
    label: "Password recovery",
    endpoints: [
      "POST /api/auth/password-reset/",
      "GET /api/auth/password-reset/validate/",
      "POST /api/auth/password-reset/confirm/",
    ],
    note: "Time-limited one-time tokens dispatched via Django Gmail SMTP.",
  },
  profile: {
    status: "live",
    label: "Account editing & password change",
    endpoints: ["GET /api/auth/me/", "PATCH /api/auth/me/", "POST /api/auth/password/change/"],
    note: "Identity editing and password change are live on Django.",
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
    status: "live",
    label: "Evaluation history",
    endpoints: ["GET /api/quizzes/history/", "GET /api/quizzes/attempts/<id>/"],
    note: "Loads real graded quiz attempts from Django System B.",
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
