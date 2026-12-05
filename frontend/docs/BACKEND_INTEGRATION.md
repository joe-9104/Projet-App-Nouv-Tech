# Athenia Frontend ↔ Django Backend Integration Guide

## 1. Environment Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `/api` | Client-side API base URL. Defaults to the same-origin Next.js proxy (`app/api/[...path]/route.ts`) so Django HTTP-only `sessionid` + `csrftoken` cookies stay first-party with zero CORS changes. |
| `BACKEND_URL` | `http://127.0.0.1:8000` | Upstream Django server URL targeted by `app/api/[...path]/route.ts`. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | *(empty)* | Optional Google OAuth 2.0 Web Client ID for `POST /api/auth/google/`. |

---

## 2. Live Implemented Endpoints (Django 5.2 + DRF 3.16)

### Authentication (`features/auth/auth.api.ts`)
Uses **Django SessionAuthentication** (`sessionid` HTTP-only cookie + `X-CSRFToken` header on mutating requests; no JWT).

| Method | Endpoint | Contract | Status |
| --- | --- | --- | --- |
| `GET` | `/api/auth/csrf/` | Returns `{ csrfToken }` and sets `csrftoken` cookie | **Live** |
| `POST` | `/api/auth/register/` | `{ email, password, first_name?, last_name? }` → `201 { user }` (creates session) | **Live** |
| `POST` | `/api/auth/login/` | `{ email, password }` → `200 { user }` (`401` on invalid credentials) | **Live** |
| `POST` | `/api/auth/google/` | `{ credential }` (Google ID token) → `200 { user }` | **Live** |
| `POST` | `/api/auth/logout/` | Invalidates Django session → `200` | **Live** |
| `GET` | `/api/auth/me/` | Returns `{ user: { id, email, first_name, last_name } }` | **Live** |

### System A — Documents & RAG (`features/documents/documents.api.ts`)
Strict `owner=request.user` isolation (`404` on foreign or missing resources).

| Method | Endpoint | Contract | Status |
| --- | --- | --- | --- |
| `POST` | `/api/documents/upload/` | Multipart `file` (PDF ≤ 10 MB, `%PDF` magic header) → `201 DocumentDto` | **Live** |
| `GET` | `/api/documents/` | Paginated (`?page=&page_size=100`) owned documents | **Live** |
| `GET` | `/api/documents/<uuid>/` | Single owned `DocumentDto` (`pending \| processing \| ready \| error`) | **Live** |
| `GET` | `/api/documents/<uuid>/file/` | Streams raw PDF bytes for PDF.js & download | **Live** |
| `GET` | `/api/documents/<uuid>/assets/<asset_uuid>` | Streams extracted figure image | **Live** |
| `POST` | `/api/documents/<uuid>/index/` | Chunks + embeds `ExtractedDocument` into pgvector (`409` if not extracted yet) | **Live** |
| `POST` | `/api/documents/search/` | `{ document_id, query, page_range?, top_k }` → ranked chunks + `source` + `visual_assets` | **Live** |

---

## 3. Required Backend Endpoints (Frontend Integration Boundaries Ready)

All modules below throw `NotIntegratedError` on unsupported server calls, never fake server persistence, and clearly separate preview/local-draft states from real backend data.

### M1 — Account & Password Recovery (`features/auth/password.api.ts`, `features/profile/profile.api.ts`)
- `PATCH /api/auth/me/` — `{ first_name?, last_name?, email? }` → `{ user }`
- `POST /api/auth/password/change/` — `{ current_password, new_password }` → `{ detail }`
- `POST /api/auth/password-reset/` — `{ email }` → `{ detail }`
- `POST /api/auth/password-reset/confirm/` — `{ token, password }` → `{ detail }`
- `GET/PATCH /api/settings/` — academic & AI citation preferences

### System A Extension — Advanced Document Management (`features/documents/documents.api.ts`)
- `DELETE /api/documents/<uuid>/` — removes owned PDF, extracted figures, and pgvector chunks (`204`, neutral `404` on foreign doc)

### System B — Generative AI, QCM & Summaries (`features/ai/ai.api.ts`, `features/quizzes/quizzes.api.ts`, `features/summaries/summaries.api.ts`)
- `POST /api/ai/chat/` — `{ document_id, message, page_range?, conversation_id? }` → `{ answer, citations[] }`
- `POST /api/ai/transform/` — `{ document_id, action: "explain"|"summarize"|"simplify"|"notes", passage }`
- `GET /api/summaries/`, `POST /api/summaries/`, `DELETE /api/summaries/<id>/` — persistent saved course summaries
- `POST /api/quizzes/generate/` — `{ course_id?, document_id?, concept_ids?, count, difficulty, types }`
- `POST /api/quizzes/<id>/submit/` — deterministic server-side QCM grading returning `SystemBToCActivityPayload`
- `GET /api/quizzes/history/` & `GET /api/quizzes/attempts/<id>/` — evaluation history & detailed per-question corrections

### System C — Learner Model, Gamification & Notifications (`features/analytics/`, `features/recommendations/`, `features/gamification/`, `features/notifications/`)
- `GET/POST /api/courses/` — course collections + document assignment
- `GET /api/analytics/concepts/`, `/mastery-history/`, `/knowledge-graph/` — must return `accuracy: null` (never `0`) when `observations < 3` and report `confidence` independently from `mastery`
- `GET /api/recommendations/` — prioritized study plan with explicit reasons & source pages
- `GET /api/gamification/summary/`, `POST /api/gamification/companion/act/`, `GET /api/gamification/badges/` — XP, levels, Mon–Sun streaks, badges, and 5-stage companion state
- `GET /api/notifications/`, `PATCH /api/notifications/<id>/read/`, `POST /api/notifications/mark-all-read/`

---

## 4. Official Page 19 System B → System C JSON Contract

Validated in `frontend/types/system-b-to-c.ts` (`systemBToCActivityPayloadSchema`):

```json
{
  "user_id": "user_123",
  "activity_id": "quiz_456",
  "activity_type": "QCM",
  "score": 60,
  "total_questions": 5,
  "completed_at": "2026-10-18T14:30:00Z",
  "document_id": "doc_789",
  "answers": [
    {
      "question_id": "q1",
      "concept_id": "loops",
      "is_correct": true,
      "points_obtained": 1,
      "points_max": 1
    }
  ]
}
```

Constraints enforced by Zod:
- `score` ∈ `[0, 100]`
- `total_questions` ≥ `1`, `answers.length` ≤ `total_questions`
- `completed_at` valid ISO-8601 timestamp with offset
- `0 ≤ points_obtained ≤ points_max`, `points_max > 0`
