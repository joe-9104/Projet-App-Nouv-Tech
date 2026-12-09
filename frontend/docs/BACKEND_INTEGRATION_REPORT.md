# Athenia — Complete Frontend-to-Backend Integration Report

> **Audience:** Athenia Backend Engineering Team (Authentication, System A, System B, System C)  
> **Scope:** Exhaustive audit of `frontend/` against `Backend/backend/`  
> **Purpose:** Document every existing frontend interface, every user action, every live vs. missing API endpoint, proposed JSON contracts, and implementation priorities so backend teammates can build and align endpoints without inspecting every React component.

---

## 1. Project Architecture and Team Responsibilities

### High-Level Architecture

Athenia uses a **Next.js 16 (App Router)** frontend (`frontend/`) communicating with a **Django 5.2 + Django REST Framework 3.16 + PostgreSQL (`pgvector`)** backend (`Backend/backend/`).

- **Same-Origin API Proxy:** All frontend requests go to `/api/...` via `frontend/app/api/[...path]/route.ts`, which forwards `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, and `HEAD` to `BACKEND_URL` (default `http://127.0.0.1:8000`).
- **Authentication Mechanism:** Django `SessionAuthentication` with an HTTP-only `sessionid` cookie and `csrftoken` cookie + `X-CSRFToken` header on all mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`). **JWT is not used.**
- **Route Guard:** `frontend/proxy.ts` checks for the `sessionid` cookie on protected routes and redirects unauthenticated visitors to `/login?next=<path>`, followed by client verification via `GET /api/auth/me/` in `frontend/features/auth/auth-provider.tsx`.
- **Error Handling Contract:** `frontend/lib/api/errors.ts` expects JSON errors using `{"error": "..."}`, `{"detail": "..."}`, or `{"errors": {"field": ["..."]}}`.

### Team Ownership Matrix

| Team / System | Responsibilities | Current Status in `Backend/backend/` |
|---|---|---|
| **Authentication** (`apps/authentication`) | Registration, login, Google OAuth, CSRF, session cookies, logout, profile editing, password change & reset | **Partially implemented** (6 endpoints live; profile edit & password flows missing) |
| **System A — Documents & RAG** (`apps/A_RAG/documents`) | PDF upload, extraction (MinerU), chunking, embeddings (`pgvector`), semantic search, visual figure assets, document CRUD | **Mostly implemented** (7 endpoints live; `DELETE`, `PATCH`, auto-extraction trigger, course FK & metadata extensions missing) |
| **System B — Generation & Evaluation** | Grounded AI explanations/chat, passage transformations, course summaries, QCM/quiz generation, answer evaluation, detailed corrections, sending results to System C | **Not yet exposed via HTTP** |
| **System C — Learner Model & Recommendations** | Concept mastery estimation, confidence/evidence modeling, knowledge graph, evaluation history analytics, study plan & recommendations, gamification (XP, companion, streaks, badges), notifications | **Not yet exposed via HTTP** |
| **Frontend** (`frontend/`) | All 21 UI routes, PDF.js viewer, workspace, quiz runner, analytics charts, knowledge atlas, study plan, gamification UI, notifications, and API integration | **Implemented** (live for Auth + System A search/upload; preview/localStorage boundaries for Systems B & C) |

---

## 2. Complete Frontend Interface Inventory

Every route and shared interactive surface in `frontend/app/` and `frontend/components/`:

| Module | Route / Surface | Primary Component(s) | Backend Status |
|---|---|---|---|
| **Marketing** | `/` | `frontend/app/(marketing)/page.tsx`, `frontend/components/marketing/*` | No backend required |
| **Error / 404** | `/*` (not-found), `(app)/error.tsx` | `frontend/app/not-found.tsx`, `frontend/app/(app)/error.tsx` | No backend required |
| **Global Shell** | All `(app)` routes | `frontend/components/layout/app-shell.tsx`, `sidebar.tsx`, `command-palette.tsx`, `notifications-menu.tsx` | Partially live |
| **Authentication** | `/login` | `frontend/app/(auth)/login/page.tsx`, `frontend/features/auth/google-button.tsx` | Live |
| **Authentication** | `/register` | `frontend/app/(auth)/register/page.tsx` | Partially live (`birthDate` local) |
| **Authentication** | `/forgot-password` | `frontend/app/(auth)/forgot-password/page.tsx` | Missing |
| **Authentication** | `/reset-password` | `frontend/app/(auth)/reset-password/page.tsx` | Missing |
| **Dashboard** | `/dashboard` | `frontend/components/dashboard/student-dashboard.tsx` | Partially live |
| **Courses** | `/courses` | `frontend/components/courses/courses-overview.tsx` | Missing (preview + local tags) |
| **Documents & RAG** | `/documents` | `frontend/components/documents/document-library.tsx`, `upload-dialog.tsx`, `document-drawer.tsx`, `delete-document-dialog.tsx` | Mostly live (`DELETE` & course FK missing) |
| **AI Workspace** | `/workspace` | `frontend/components/ai-workspace/workspace-picker.tsx` | Live |
| **AI Workspace** | `/workspace/[documentId]` | `frontend/components/ai-workspace/study-workspace-shell.tsx`, `pdf-viewer.tsx`, `ai-tutor-panel.tsx`, `saved-summaries-drawer.tsx` | Partially live (RAG search live; LLM chat & summaries missing) |
| **Quizzes** | `/quizzes` | `frontend/components/quizzes/quiz-center-client.tsx` | Missing (local fallback) |
| **Quizzes** | `/quizzes/session` | `frontend/components/quizzes/quiz-session-client.tsx` | Missing (local scoring) |
| **Quizzes** | `/quizzes/results` | `frontend/components/quizzes/quiz-results-client.tsx` | Missing (local results) |
| **Quizzes** | `/quizzes/history` | `frontend/components/quizzes/quiz-history-view.tsx` | Missing (local + sample) |
| **Analytics** | `/analytics` | `frontend/components/analytics/analytics-view.tsx` | Missing (preview) |
| **Knowledge Map** | `/knowledge-map` | `frontend/components/knowledge-map/knowledge-map-view.tsx`, `knowledge-map-atlas.tsx`, `concept-inspector.tsx` | Missing (preview) |
| **Study Plan** | `/study-plan` | `frontend/components/study-plan/study-plan-view.tsx`, `study-plan-sidebar.tsx`, `custom-block-form.tsx` | Missing (preview + localStorage) |
| **Gamification** | `/gamification` | `frontend/components/gamification/gamification-view.tsx`, `companion-card.tsx`, `streak-widget.tsx`, `xp-level-card.tsx`, `badges-gallery.tsx` | Missing (preview + memory state) |
| **Notifications** | `/notifications` | `frontend/components/notifications/notifications-center.tsx` | Missing (preview + localStorage) |
| **Profile** | `/profile` | `frontend/components/account/account-views.tsx` (`ProfileView`), `pedagogical-profile-section.tsx` | Partially live (read identity live; edit/password/pedagogical missing) |
| **Settings** | `/settings` | `frontend/components/account/account-views.tsx` (`SettingsView`) | Missing (localStorage) |

---

## 3. Detailed Backend Requirements by Interface

### 3.1 Marketing Landing Page & Error Pages

**Frontend routes:** `/`, `/*` (Not Found), App Error Boundary  
**Frontend components:** `frontend/app/(marketing)/page.tsx`, `frontend/components/marketing/*`, `frontend/app/not-found.tsx`, `frontend/app/(app)/error.tsx`  
**What the student does:** Explores product features, interactive UI demos, and navigates to `/login` or `/register`.  
**Backend requirements:** **No backend request required for this interface in its current implementation.** All interactive previews use static local fixtures.

---

### 3.2 Global App Shell, Sidebar & Command Palette (`⌘K`)

**Frontend route:** Shared layout across all authenticated `(app)` routes  
**Frontend components:** `frontend/components/layout/app-shell.tsx`, `frontend/components/layout/sidebar.tsx`, `frontend/components/layout/command-palette.tsx`, `frontend/components/layout/notifications-menu.tsx`

**What the student does:**
- Navigates between modules via the collapsible sidebar or mobile drawer.
- Opens the `⌘K` Command Palette to search across uploaded PDFs, courses, concepts, and pages.
- Opens the Notifications dropdown bell, marks items read/unread, or clicks "Mark all read".
- Signs out via the sidebar account menu.

**What the interface needs:**
- Current authenticated user (`id`, `email`, `first_name`, `last_name`).
- User's uploaded documents (`id`, `original_filename`, `status`).
- User's courses (`id`, `code`, `title`) and concepts (`id`, `name`, `courseId`) for `⌘K` search.
- Unread notification count and latest notifications (top 6).

**Required backend requests:**

| Action | HTTP Method | Endpoint | Purpose |
|---|---|---|---|
| Restore current user | `GET` | `/api/auth/me/` | Display user initials, name, email |
| Sign out | `POST` | `/api/auth/logout/` | End Django session |
| Fetch PDFs for `⌘K` | `GET` | `/api/documents/?page=1&page_size=100` | Search student PDFs |
| Fetch courses for `⌘K` | `GET` | `/api/courses/` *(Proposed)* | Search courses |
| Fetch concepts for `⌘K` | `GET` | `/api/analytics/concepts/` *(Proposed)* | Search concepts |
| Fetch notifications dropdown | `GET` | `/api/notifications/` *(Proposed)* | Unread badge + latest 6 items |
| Toggle notification read | `PATCH` | `/api/notifications/{id}/read/` *(Proposed)* | Mark single item read/unread |
| Mark all read | `POST` | `/api/notifications/mark-all-read/` *(Proposed)* | Clear unread badge |

**Example response (`GET /api/auth/me/` — live):**
```json
{
  "user": {
    "id": 7,
    "email": "clara.moreau@university.edu",
    "first_name": "Clara",
    "last_name": "Moreau"
  }
}
```

**Backend responsibilities:** Maintain session auth, expose courses/concepts list for search, and persist notification read state.  
**Current status:** Partially implemented (Auth + Documents live; Courses, Concepts, Notifications missing).  
**Dependencies:** Authentication, System A, System C.

---

### 3.3 Login & Google Sign-In

**Frontend route:** `/login`  
**Frontend components:** `frontend/app/(auth)/login/page.tsx`, `frontend/features/auth/google-button.tsx`, `frontend/features/auth/auth-shell.tsx`

**What the student does:** Signs in with email/password or Google Identity Services, then is redirected to `/dashboard` (or `?next=`).

**What the interface needs:**
- CSRF token before mutating requests.
- Authenticated user object and HTTP-only `sessionid` cookie.
- Clear error message on invalid credentials (`401`) or disabled account (`403`).

**Required backend requests:**

| Action | HTTP Method | Endpoint | Purpose |
|---|---|---|---|
| Initialize CSRF | `GET` | `/api/auth/csrf/` | Obtain `csrftoken` cookie & token |
| Email/password login | `POST` | `/api/auth/login/` | Authenticate and set `sessionid` |
| Google OAuth login | `POST` | `/api/auth/google/` | Verify Google ID token and login |

**Example response (`POST /api/auth/login/` — live):**
```json
{
  "user": {
    "id": 7,
    "email": "clara.moreau@university.edu",
    "first_name": "Clara",
    "last_name": "Moreau"
  }
}
```

**Backend responsibilities:** Already implemented. Ensure `GOOGLE_OAUTH_CLIENT_ID` is configured in production/staging if Google login is enabled.  
**Current status:** Already implemented.  
**Dependencies:** Authentication.

---

### 3.4 Registration

**Frontend route:** `/register`  
**Frontend components:** `frontend/app/(auth)/register/page.tsx`, `frontend/features/auth/schemas.ts`, `frontend/features/auth/password-fields.tsx`

**What the student does:** Creates an account by entering First name, Last name, Email, Date of birth, Password, Confirm password, and accepting academic terms.

**What the interface needs:**
- Account creation and automatic login (`201 Created` + `sessionid` cookie).
- Field-level validation errors (`errors.email`, `errors.password`, `errors.first_name`, `errors.last_name`).
- Optional persistence for `birth_date` (currently saved in `localStorage["athenia.preferences.v1"]` because Django's built-in `User` has no `birth_date` field).

**Required backend requests:**

| Action | HTTP Method | Endpoint | Purpose |
|---|---|---|---|
| Initialize CSRF | `GET` | `/api/auth/csrf/` | Obtain CSRF cookie |
| Create account | `POST` | `/api/auth/register/` | Register user and open session |
| Google sign-up | `POST` | `/api/auth/google/` | Provision account via Google |

**Example response (`POST /api/auth/register/` — live):**
```json
{
  "user": {
    "id": 8,
    "email": "clara.moreau@university.edu",
    "first_name": "Clara",
    "last_name": "Moreau"
  }
}
```

**Backend responsibilities:** Already implemented for core registration. Optionally extend `User` / `StudentProfile` to store `birth_date` (*To confirm with backend team*).  
**Current status:** Partially implemented (live registration works; `birth_date` persistence not yet in Django).  
**Dependencies:** Authentication.

---

### 3.5 Forgot Password & Reset Password

**Frontend routes:** `/forgot-password`, `/reset-password?token=...`  
**Frontend components:** `frontend/app/(auth)/forgot-password/page.tsx`, `frontend/app/(auth)/reset-password/page.tsx`, `frontend/features/auth/password.api.ts`

**What the student does:** Requests a password recovery link by email, then opens `/reset-password?token=<token>` to set a new password.

**What the interface needs:**
- Endpoint to send a recovery email without leaking whether the email exists.
- Endpoint to validate the token and update the password.

**Required backend requests:**

| Action | HTTP Method | Endpoint | Purpose |
|---|---|---|---|
| Request reset email | `POST` | `/api/auth/password-reset/` *(Proposed)* | Trigger password recovery email |
| Confirm password reset | `POST` | `/api/auth/password-reset/confirm/` *(Proposed)* | Validate token and set new password |

**Example response (`POST /api/auth/password-reset/` — proposed):**
```json
{
  "detail": "If an account exists for this email, a recovery link has been sent."
}
```

**Backend responsibilities:** Generate time-limited signed reset tokens, send recovery emails pointing to `<FRONTEND_URL>/reset-password?token=...`, validate tokens, enforce Django password validators, and invalidate used tokens.  
**Current status:** Missing.  
**Dependencies:** Authentication.

---

### 3.6 Student Dashboard

**Frontend route:** `/dashboard`  
**Frontend components:** `frontend/components/dashboard/student-dashboard.tsx`, `frontend/components/gamification/dashboard-gamification-strip.tsx`, `frontend/components/documents/upload-dialog.tsx`

**What the student does:** Views a unified overview: KPI counters (uploaded documents, calibrated mastery, weekly study time, concept coverage), Minerva companion/XP/streak strip, "Continue learning" shortcut, active courses grid, recent documents table, weekly study activity bar chart, top 3 recommended next actions, and recent milestones. Can upload a PDF directly from the header.

**What the interface needs:**
- Paginated documents list + total count and `ready` count.
- Courses summary with mastery % and concept counts.
- Aggregated learner KPIs (overall calibrated mastery, weekly study minutes, daily minutes Mon–Sun, concept coverage).
- Top 3 prioritized recommendations.
- Gamification snapshot (XP, level, streak, companion mini-state, badges count, recent milestones).

**Required backend requests:**

| Action | HTTP Method | Endpoint | Purpose |
|---|---|---|---|
| List recent documents | `GET` | `/api/documents/?page=1&page_size=100` | Document KPIs, Continue card, Recent table |
| Upload PDF | `POST` | `/api/documents/upload/` | Quick PDF upload modal |
| Get active courses | `GET` | `/api/courses/` *(Proposed)* | 2x2 Active Courses grid |
| Get mastery & study stats | `GET` | `/api/analytics/concepts/` *(Proposed)* | Mastery %, coverage, strong/weak counts |
| Get weekly activity | `GET` | `/api/analytics/study-activity/` *(Proposed)* | Mon–Sun minutes bar chart + total hours |
| Get recommendations | `GET` | `/api/recommendations/` *(Proposed)* | Top 3 "Recommended next" cards |
| Get gamification strip | `GET` | `/api/gamification/summary/` *(Proposed)* | XP, streak, Minerva, badges, milestones |

**Example response (aggregated from existing + proposed endpoints; see Section 7 for each payload).**

**Backend responsibilities:** Documents are live. System C must expose courses, concept mastery, weekly study time, recommendations, and gamification summary (returning clean zero-history states for new students with no activity).  
**Current status:** Partially implemented (only Documents & Upload are live).  
**Dependencies:** System A, System C.

---

### 3.7 My Courses

**Frontend route:** `/courses`  
**Frontend components:** `frontend/components/courses/courses-overview.tsx`, `frontend/features/courses/courses.api.ts`, `frontend/features/courses/local-course-tags.ts`

**What the student does:** Views enrolled/created courses, creates a new course, filters courses by code, views concept mastery per course, uploads PDFs into a course, and inspects uploaded PDFs tagged to each course.

**What the interface needs:**
- List of courses (`id`, `code`, `title`, `semester`, `documentCount`, `conceptCount`, `masteredConcepts`, `mastery`, `lastActivity`).
- Concepts belonging to each course (`id`, `name`, `accuracy`, `observations`, `confidence`).
- Ability to create a course and assign uploaded documents to a course.

**Required backend requests:**

| Action | HTTP Method | Endpoint | Purpose |
|---|---|---|---|
| List courses | `GET` | `/api/courses/` *(Proposed)* | Load student courses + mastery rollups |
| Create course | `POST` | `/api/courses/` *(Proposed)* | Create a new course collection |
| Assign document to course | `PATCH` | `/api/documents/{id}/` *(Proposed)* | Persist `course_id` on a document |
| List course concepts | `GET` | `/api/analytics/concepts/?course_id={id}` *(Proposed)* | Display concepts & mastery badges |
| List documents | `GET` | `/api/documents/` | Display uploaded PDFs |

**Example response (`GET /api/courses/` — proposed):**
```json
{
  "results": [
    {
      "id": "cs229",
      "code": "CS 229",
      "title": "Machine Learning",
      "semester": "Fall 2026",
      "document_count": 3,
      "concept_count": 6,
      "mastered_concepts": 2,
      "mastery": 68,
      "last_activity": "2026-12-04T19:00:00Z"
    }
  ]
}
```

**Backend responsibilities:** Create a Course model owned by the user, allow linking `Document.course` (nullable FK), and aggregate concept mastery per course via System C.  
**Current status:** Missing (currently uses `mocks/learning.ts` + `localStorage["athenia.document.courseMap"]`).  
**Dependencies:** System A (document-to-course FK), System C (course mastery rollups).

---

### 3.8 Document Library

**Frontend route:** `/documents`  
**Frontend components:** `frontend/components/documents/document-library.tsx`, `upload-dialog.tsx`, `document-drawer.tsx`, `delete-document-dialog.tsx`, `frontend/features/documents/documents.api.ts`

**What the student does:** Views all uploaded PDFs, uploads new PDFs (drag-and-drop or dialog, max 10 MB), filters by filename/status/course, inspects 4-stage pipeline status (`pending` / `processing` / `ready` / `error`), triggers RAG indexing, downloads original PDFs, assigns a course tag, or deletes a document.

**What the interface needs:**
- Document `id`, `original_filename`, `status`, `created_at`, `updated_at`.
- Useful extensions (currently absent from `DocumentResponseSerializer`): `file_size`, `page_count`, `course_id`, `is_indexed`, `chunk_count` (*To confirm*).
- Automatic extraction trigger after upload (currently `POST /api/documents/upload/` saves `status='pending'` without running `ExtractionService`).
- Document deletion endpoint.

**Required backend requests:**

| Action | HTTP Method | Endpoint | Purpose |
|---|---|---|---|
| List documents | `GET` | `/api/documents/?page=1&page_size=100` | Populate library table (polls every 4s while processing) |
| Upload PDF | `POST` | `/api/documents/upload/` | Upload multipart `file` (`.pdf`, <= 10 MB) |
| Get document details | `GET` | `/api/documents/{id}/` | Populate detail drawer |
| Download / view PDF | `GET` | `/api/documents/{id}/file/` | Stream PDF bytes |
| Trigger RAG indexing | `POST` | `/api/documents/{id}/index/` | Chunk & embed extracted document into `pgvector` |
| Update document metadata | `PATCH` | `/api/documents/{id}/` *(Proposed)* | Assign `course_id` or rename |
| Delete document | `DELETE` | `/api/documents/{id}/` *(Proposed)* | Delete document, chunks, figures, and extracted data |

**Example response (`GET /api/documents/` — live):**
```json
{
  "count": 2,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": "11111111-1111-4111-8111-111111111111",
      "original_filename": "Lecture_08_Backpropagation.pdf",
      "status": "ready",
      "created_at": "2026-12-03T14:00:00Z",
      "updated_at": "2026-12-04T19:00:00Z"
    }
  ]
}
```

**Backend responsibilities:** Add `DELETE /api/documents/{id}/` (cascading deletion of `ExtractedDocument`, `DocumentChunk`, `DocumentFigure` + storage files), add `PATCH /api/documents/{id}/` for course tagging, and wire automatic background extraction/indexing on upload (or expose an explicit `POST /api/documents/{id}/extract/` endpoint).  
**Current status:** Partially implemented (5 endpoints live; `DELETE`, `PATCH`, and auto-extraction missing).  
**Dependencies:** System A.

---

### 3.9 AI Study Workspace Picker & Study Workspace (PDF Viewer + AI Tutor + Saved Summaries)

**Frontend routes:** `/workspace`, `/workspace/[documentId]`  
**Frontend components:** `frontend/components/ai-workspace/workspace-picker.tsx`, `study-workspace-shell.tsx`, `pdf-viewer.tsx`, `ai-tutor-panel.tsx`, `tutor-message-card.tsx`, `saved-summaries-drawer.tsx`, `frontend/features/ai/use-rag-tutor.ts`, `frontend/features/ai/ai.api.ts`, `frontend/features/summaries/summaries.api.ts`

**What the student does:**
1. Picks an uploaded PDF (or demo document) on `/workspace`.
2. Reads the PDF inside the PDF.js viewer (zoom, page jump, in-document search, text selection toolbar to highlight or ask AI about selected passage).
3. Asks questions in the AI Tutor panel, optionally scoping to the current page (`Cite Page N`), or clicks quick actions (`Explain`, `Summarize`, `Simplify`, `Create Study Notes`).
4. Clicks citation chips (`p.12`) to jump directly to the referenced page and inspects referenced figure assets.
5. Saves an AI response as a **Course Summary** and manages saved summaries in the drawer.
6. Launches a quiz from the active document (`/quizzes?doc={id}`).

**What the interface needs:**
- Raw PDF stream (`GET /api/documents/{id}/file/`).
- Figure asset images (`GET /api/documents/{id}/assets/{asset_id}`).
- Semantic passage retrieval (`POST /api/documents/search/`) — **currently live and used directly as fallback**.
- Grounded LLM answer generation (`POST /api/ai/chat/`) and passage transformations (`POST /api/ai/transform/`).
- Persistent conversation history per document (*To confirm*).
- CRUD endpoints for Saved Summaries (`GET/POST /api/summaries/`, `DELETE /api/summaries/{id}/`).
- Optional sync for PDF text highlights (*To confirm*).

**Required backend requests:**

| Action | HTTP Method | Endpoint | Purpose |
|---|---|---|---|
| Get document metadata | `GET` | `/api/documents/{id}/` | Workspace header & status |
| Stream PDF for PDF.js | `GET` | `/api/documents/{id}/file/` | Render pages in browser |
| Fetch figure image | `GET` | `/api/documents/{id}/assets/{asset_id}` | Display referenced diagrams |
| Trigger RAG indexing | `POST` | `/api/documents/{id}/index/` | Index if `not_indexed` |
| Semantic passage search | `POST` | `/api/documents/search/` | Retrieve relevant passages & visual assets |
| Grounded AI chat answer | `POST` | `/api/ai/chat/` *(Proposed)* | Generate cited explanation using System A + System B |
| Passage transform action | `POST` | `/api/ai/transform/` *(Proposed)* | Explain / Summarize / Simplify / Study Notes on passage |
| List saved summaries | `GET` | `/api/summaries/` *(Proposed)* | Populate Saved Summaries drawer |
| Save a summary | `POST` | `/api/summaries/` *(Proposed)* | Persist generated summary |
| Delete a summary | `DELETE` | `/api/summaries/{id}/` *(Proposed)* | Remove saved summary |

**Example response (`POST /api/documents/search/` — live):**
```json
{
  "document_id": "11111111-1111-4111-8111-111111111111",
  "results": [
    {
      "chunk_id": "chunk_0012",
      "text": "Repeated multiplication of layer Jacobians with singular values strictly below 1 causes exponential gradient decay.",
      "relevance_score": 0.9412,
      "source": {
        "page_start": 12,
        "page_end": 12,
        "section_title": "3.2 Jacobian Products",
        "block_ids": ["b_104"]
      },
      "visual_assets": [
        {
          "asset_id": "33333333-3333-4333-8333-333333333333",
          "page": 12,
          "caption": "Figure 3.1: Gradient norm decay across depth",
          "access_path": "/api/documents/11111111-1111-4111-8111-111111111111/assets/33333333-3333-4333-8333-333333333333"
        }
      ]
    }
  ]
}
```

**Backend responsibilities:** System A retrieval is live. System B must orchestrate `System A search -> LLM grounded generation` returning synthesized markdown answers + structured page citations + visual assets, plus summary persistence.  
**Current status:** Partially implemented (PDF viewing, indexing, and raw RAG search are live; LLM answer generation, transformations, chat history, and saved summaries are missing).  
**Dependencies:** System A, System B.

---

### 3.10 Quiz Center, Quiz Runner & Quiz Results

**Frontend routes:** `/quizzes`, `/quizzes/session`, `/quizzes/results`  
**Frontend components:** `frontend/components/quizzes/quiz-center-client.tsx`, `quiz-session-client.tsx`, `quiz-results-client.tsx`, `frontend/features/quizzes/quizzes.api.ts`, `frontend/features/quizzes/quiz-store.ts`

**What the student does:**
1. On `/quizzes`, configures a quiz (course, document, target concepts, question count `5|8|10`, difficulty `foundational|exam|research`, question types `single-qcm|conceptual-derivation|multi-select`) or clicks a preset/recommended quiz.
2. On `/quizzes/session`, answers questions with a countdown timer, optional instant-check mode, review flags, and submits the quiz.
3. On `/quizzes/results`, reviews overall score, concept accuracy chart, epistemic mastery badges (`< 3` observations = `Unknown`), per-question explanations + PDF page citations, retakes the quiz, or adds weak concepts to the Study Plan.

**What the interface needs:**
- Generated quiz with unique `id`, `title`, `courseCode`, `documentId`, `timeLimitSeconds`, and array of `questions` (`id`, `conceptId`, `concept`, `prompt`, `context?`, `options[]`, `correctId`, `explanation`, `source: { page, section }`).
- Server-side answer grading returning per-question correctness, points obtained/max, overall score (`0–100`), explanations, and the `SystemBToCActivityPayload` event emitted to System C.
- Ability to retrieve past attempt results by `attemptId`.

**Required backend requests:**

| Action | HTTP Method | Endpoint | Purpose |
|---|---|---|---|
| List ready documents | `GET` | `/api/documents/` | Populate source document selector |
| Generate quiz | `POST` | `/api/quizzes/generate/` *(Proposed)* | Generate grounded QCMs via System B (+ System A) |
| Submit & evaluate quiz | `POST` | `/api/quizzes/{id}/submit/` *(Proposed)* | Grade answers, return corrections, notify System C |
| Get evaluation result | `GET` | `/api/quizzes/attempts/{attemptId}/` *(Proposed)* | Load detailed attempt results & corrections |

**Example response (`POST /api/quizzes/generate/` — proposed):**
```json
{
  "id": "quiz_9f82a1",
  "title": "Backpropagation & Gradient Flow — Exam Practice",
  "course_id": "cs229",
  "course_code": "CS 229",
  "document_id": "11111111-1111-4111-8111-111111111111",
  "document_title": "Lecture_08_Backpropagation.pdf",
  "time_limit_seconds": 600,
  "questions": [
    {
      "id": "q1",
      "concept_id": "backprop",
      "concept": "Backpropagation",
      "prompt": "Why do gradients vanish in deep networks with sigmoid activations?",
      "options": [
        { "id": "a", "text": "Repeated Jacobian products have derivative values <= 0.25" },
        { "id": "b", "text": "Weights are always initialized to zero" }
      ],
      "source": { "page": 12, "section": "3.2 Jacobian Products" }
    }
  ]
}
```

**Backend responsibilities:** System B retrieves relevant chunks from System A, generates grounded QCMs with `concept_id` tags, stores the quiz, grades student submissions server-side, emits `SystemBToCActivityPayload` to System C, and returns full corrections + updated mastery summary.  
**Current status:** Missing (frontend falls back to local `question-bank.ts` + `sessionStorage`/`localStorage`).  
**Dependencies:** System A, System B, System C.

---

### 3.11 Evaluation History

**Frontend route:** `/quizzes/history`  
**Frontend components:** `frontend/components/quizzes/quiz-history-view.tsx`, `frontend/features/quizzes/use-evaluation-history.ts`, `frontend/features/quizzes/quizzes.api.ts`

**What the student does:** Reviews all past completed quizzes, filters by search/course/date range (`all|7d|30d`), sorts by date or score, inspects aggregate KPIs, and opens the Correction Dialog showing question-by-question answers plus the System B → C payload.

**What the interface needs:**
- Paginated list of `AssessmentHistoryRecord` items (`id`, `title`, `courseId`, `courseCode`, `documentId`, `documentTitle`, `activityType`, `score`, `correctCount`, `totalQuestions`, `elapsedSeconds`, `completedAt`, `conceptsEvaluated[]`, `payload`).
- Detailed attempt correction payload when clicking "View correction".

**Required backend requests:**

| Action | HTTP Method | Endpoint | Purpose |
|---|---|---|---|
| List evaluation history | `GET` | `/api/quizzes/history/` *(Proposed)* | Load completed quiz attempts & summary KPIs |
| Get attempt correction | `GET` | `/api/quizzes/attempts/{id}/` *(Proposed)* | Load full question-by-question correction |

**Example response (`GET /api/quizzes/history/` — proposed):**
```json
{
  "count": 1,
  "summary": {
    "total_evaluations": 1,
    "average_score": 80,
    "total_questions_answered": 5,
    "distinct_concepts_count": 3
  },
  "results": [
    {
      "id": "att_102",
      "title": "Backpropagation & Gradient Flow",
      "course_id": "cs229",
      "course_code": "CS 229",
      "document_id": "11111111-1111-4111-8111-111111111111",
      "document_title": "Lecture_08_Backpropagation.pdf",
      "activity_type": "QCM",
      "score": 80,
      "correct_count": 4,
      "total_questions": 5,
      "elapsed_seconds": 215,
      "completed_at": "2026-12-04T19:15:00Z",
      "concepts_evaluated": ["backprop", "vanishing-grad", "chain-rule"]
    }
  ]
}
```

**Backend responsibilities:** Persist every graded quiz attempt in System B/C and return searchable history + detailed question corrections.  
**Current status:** Missing (merges `localStorage` attempts + preview fixtures).  
**Dependencies:** System B, System C.

---

### 3.12 Learning Analytics

**Frontend route:** `/analytics`  
**Frontend components:** `frontend/components/analytics/analytics-view.tsx`, `knowledge-distribution-strip.tsx`, `mastery-trajectory-chart.tsx`, `mastery-evidence-matrix.tsx`, `strong-weak-lists.tsx`, `concept-breakdown-table.tsx`, `study-activity-section.tsx`, `frontend/features/analytics/analytics.api.ts`

**What the student does:** Filters analytics by course, inspects mastery distribution across 4 epistemic states (`High`, `Developing`, `Low`, `Unknown`), views 6-week mastery trajectory, analyzes the Accuracy vs. Observations scatter matrix, reviews strong/weak concepts, sorts/filters the concept table, and inspects daily study minutes + recent learning activity.

**What the interface needs:**
- All student concepts with `id`, `name`, `courseId`, `accuracy` (`number | null`), `observations`, `confidence` (`insufficient | low | moderate | high`), `recent[]`, `lastPracticed`.
- Weekly mastery history (`week`, `mastery`, `observations`) globally and per course.
- Daily study minutes (Mon–Sun) and recent learning activity feed (`quiz | reading | ai | upload`).
- **Epistemic rule:** Concepts with `< 3` observations must be treated as `Unknown` (`confidence: "insufficient"`).

**Required backend requests:**

| Action | HTTP Method | Endpoint | Purpose |
|---|---|---|---|
| Get concept mastery list | `GET` | `/api/analytics/concepts/` *(Proposed)* | Distribution, evidence matrix, table, strong/weak |
| Get mastery trajectory | `GET` | `/api/analytics/mastery-history/` *(Proposed)* | 6-week mastery line chart |
| Get study activity & time | `GET` | `/api/analytics/study-activity/` *(Proposed)* | Weekly minutes bar chart + activity feed |

**Example response (`GET /api/analytics/concepts/` — proposed):**
```json
{
  "results": [
    {
      "id": "backprop",
      "name": "Backpropagation",
      "course_id": "cs229",
      "accuracy": 86,
      "observations": 7,
      "state": "high",
      "confidence": "high",
      "related": ["chain-rule", "vanishing-grad"],
      "recent": [75, 80, 86],
      "last_practiced": "2026-12-04T19:15:00Z"
    }
  ]
}
```

**Backend responsibilities:** System C computes mastery, observation counts, confidence levels, historical snapshots, and study-time telemetry from student activity logs.  
**Current status:** Missing (100% mock fixtures).  
**Dependencies:** System C.

---

### 3.13 Knowledge Map

**Frontend route:** `/knowledge-map`  
**Frontend components:** `frontend/components/knowledge-map/knowledge-map-view.tsx`, `knowledge-map-atlas.tsx`, `concept-inspector.tsx`

**What the student does:** Explores an interactive pan/zoom concept constellation across courses, filters by mastery state, searches/focuses concepts, inspects relationships and cross-course bridges, and launches targeted quizzes or study sessions from any node.

**What the interface needs:**
- Concept nodes (same mastery fields as Analytics) + directed/undirected `related` concept IDs.
- Cross-course bridge edges with explanatory notes (`fromConceptId`, `toConceptId`, `note`).
- Course groupings (`courseId`, `code`, `title`).

**Required backend requests:**

| Action | HTTP Method | Endpoint | Purpose |
|---|---|---|---|
| Get knowledge graph | `GET` | `/api/analytics/knowledge-graph/` *(Proposed)* | Load concept nodes, edges, and cross-course bridges |

**Example response (`GET /api/analytics/knowledge-graph/` — proposed):**
```json
{
  "courses": [{ "id": "cs229", "code": "CS 229", "title": "Machine Learning" }],
  "nodes": [
    {
      "id": "backprop",
      "name": "Backpropagation",
      "course_id": "cs229",
      "accuracy": 86,
      "observations": 7,
      "confidence": "high",
      "related": ["chain-rule", "jacobian"]
    }
  ],
  "bridges": [
    {
      "from_concept_id": "backprop",
      "to_concept_id": "jacobian",
      "note": "Backpropagation applies the multivariable chain rule via Jacobian products."
    }
  ]
}
```

**Backend responsibilities:** System C builds and returns the student's concept graph and mastery overlay (frontend computes SVG layout coordinates if positions are not provided).  
**Current status:** Missing (100% mock fixtures).  
**Dependencies:** System C (with concept extraction from System A/B).

---

### 3.14 Study Plan & Recommendations

**Frontend route:** `/study-plan`  
**Frontend components:** `frontend/components/study-plan/study-plan-view.tsx`, `study-plan-item-card.tsx`, `custom-block-form.tsx`, `study-plan-sidebar.tsx`, `frontend/features/recommendations/use-study-plan.ts`, `recommendations.api.ts`

**What the student does:** Views prioritized recommended study activities (`high | medium | diagnostic`), filters by status/course/priority, marks activities complete, snoozes items until tomorrow, creates/deletes custom study blocks, checks off weekly objectives, and tracks mastery gap targets.

**What the interface needs:**
- Prioritized recommendations (`id`, `priority`, `courseId`, `conceptId`, `title`, `reason`, `objective`, `minutes`, `action: "quiz" | "workspace" | "diagnostic"`, `targetMastery`).
- Weekly objectives checklist and completed-this-week history.
- Mutations to mark complete, snooze, create/delete custom blocks, and toggle weekly objectives.

**Required backend requests:**

| Action | HTTP Method | Endpoint | Purpose |
|---|---|---|---|
| Get recommendations & plan | `GET` | `/api/recommendations/` *(Proposed)* | Load personalized study blocks & objectives |
| Complete study item | `POST` | `/api/study-plan/items/{id}/complete/` *(Proposed)* | Mark block done and update weekly progress |
| Snooze study item | `POST` | `/api/study-plan/items/{id}/snooze/` *(Proposed)* | Defer activity to tomorrow |
| Create custom study block | `POST` | `/api/study-plan/blocks/` *(Proposed)* | Save student-created study block |
| Delete custom study block | `DELETE` | `/api/study-plan/blocks/{id}/` *(Proposed)* | Remove custom block |
| Toggle weekly objective | `PATCH` | `/api/study-plan/objectives/{id}/` *(Proposed)* | Persist checkbox state |

**Example response (`GET /api/recommendations/` — proposed):**
```json
{
  "recommendations": [
    {
      "id": "rec_01",
      "priority": "high",
      "course_id": "cs229",
      "concept_id": "vanishing-grad",
      "title": "Stabilize Vanishing Gradients",
      "reason": "Accuracy is 42% across 5 observations.",
      "objective": "Reach 75% accuracy on Jacobian product questions",
      "minutes": 20,
      "action": "quiz",
      "status": "upcoming"
    }
  ],
  "weekly_objectives": [
    { "id": "obj_1", "label": "Complete 3 targeted quizzes", "done": false }
  ]
}
```

**Backend responsibilities:** System C ranks weak/uncalibrated concepts into actionable recommendations and persists student plan state (completions, snoozes, custom blocks).  
**Current status:** Missing (mock fixtures + `localStorage["athenia:study-plan:v1"]`).  
**Dependencies:** System C.

---

### 3.15 Gamification & Virtual Companion (Minerva)

**Frontend route:** `/gamification` (and compact strip on `/dashboard`)  
**Frontend components:** `frontend/components/gamification/gamification-view.tsx`, `companion-card.tsx`, `streak-widget.tsx`, `xp-level-card.tsx`, `badges-gallery.tsx`, `dashboard-gamification-strip.tsx`, `frontend/features/gamification/gamification.api.ts`

**What the student does:** Tracks total XP, current level & evolution stage (Levels 1–5), daily study streak & Mon–Sun cadence, XP transaction ledger, badges across 5 categories (`consistency | assessment | mastery | exploration | progress`), and interacts with Minerva (`study | train | rest | celebrate`).

**What the interface needs:**
- Full `GamificationSnapshot` (`xp`, `streak`, `companion`, `badges`, `recentEvents`).
- Server-side companion interaction endpoint updating `energy`, `happiness`, `focus`, `mood`, `message`, `lastInteractionAt` without fabricating client-side XP.

**Required backend requests:**

| Action | HTTP Method | Endpoint | Purpose |
|---|---|---|---|
| Get gamification snapshot | `GET` | `/api/gamification/summary/` *(Proposed)* | Load XP, level, streak, companion, badges, events |
| Perform companion action | `POST` | `/api/gamification/companion/act/` *(Proposed)* | Persist `study \| train \| rest \| celebrate` action |

**Example response (`GET /api/gamification/summary/` — proposed):**
```json
{
  "xp": {
    "total_xp": 840,
    "level": 3,
    "level_title": "Scholar Owl",
    "current_level_xp": 240,
    "next_level_xp": 400,
    "transactions": [
      { "id": "tx_1", "source": "quiz", "label": "Completed Backpropagation Quiz", "amount": 60, "created_at": "2026-12-04T19:15:00Z" }
    ]
  },
  "streak": {
    "current_streak": 3,
    "longest_streak": 11,
    "daily_goal_minutes": 30,
    "today_minutes": 25,
    "week": [
      { "day_short": "Mon", "date_iso": "2026-12-01", "minutes_studied": 35, "goal_minutes": 30, "status": "completed" }
    ]
  },
  "companion": {
    "name": "Minerva",
    "species": "Academic Owl",
    "level": 3,
    "title": "Scholar Owl",
    "mood": "focused",
    "energy": 82,
    "happiness": 88,
    "focus": 91,
    "message": "Ready to review gradient flow?",
    "last_interaction_at": "2026-12-04T18:40:00Z"
  },
  "badges": [],
  "recent_events": []
}
```

**Backend responsibilities:** Award XP/badges/streaks strictly from verified backend events (quiz completion, study sessions, daily goals) and persist Minerva's state. Return zero-history defaults for new students (`0 XP`, `level: 1`, `current_streak: 0`).  
**Current status:** Missing (mock fixtures + in-memory companion action state).  
**Dependencies:** System C.

---

### 3.16 Notifications Center

**Frontend route:** `/notifications` (and bell dropdown in `AppShell`)  
**Frontend components:** `frontend/components/notifications/notifications-center.tsx`, `frontend/components/layout/notifications-menu.tsx`, `frontend/features/notifications/notifications.api.ts`

**What the student does:** Filters notifications by group (`All | Unread | Rewards | Study activity`) and category (9 categories: `general`, `study_reminder`, `recommendation`, `quiz_result`, `xp_reward`, `level_up`, `badge_unlocked`, `streak_milestone`, `companion`), marks single notifications read/unread, marks all read, and clicks through to target routes (`href`).

**What the interface needs:**
- `NotificationsPage`: `count`, `unread_count`, `results[]` (`id`, `category`, `title`, `description`, `createdAt`, `read`, `href?`, `meta?`).
- Mutations to update read status.

**Required backend requests:**

| Action | HTTP Method | Endpoint | Purpose |
|---|---|---|---|
| List notifications | `GET` | `/api/notifications/` *(Proposed)* | Load feed + unread count |
| Set read status | `PATCH` | `/api/notifications/{id}/read/` *(Proposed)* | Toggle `read: true \| false` |
| Mark all read | `POST` | `/api/notifications/mark-all-read/` *(Proposed)* | Mark all user notifications read |

**Example response (`GET /api/notifications/` — proposed):**
```json
{
  "count": 2,
  "unread_count": 1,
  "results": [
    {
      "id": "notif_41",
      "category": "quiz_result",
      "title": "Backpropagation quiz graded — 80%",
      "description": "4 of 5 answers correct. Vanishing Gradients added to your review queue.",
      "created_at": "2026-12-04T19:15:05Z",
      "read": false,
      "href": "/quizzes/results?attemptId=att_102",
      "meta": "+60 XP"
    }
  ]
}
```

**Backend responsibilities:** Emit notifications when quizzes are graded, documents finish indexing, recommendations update, or gamification milestones trigger; store per-user read flags.  
**Current status:** Missing (mock fixtures + `localStorage["athenia.notifications.readOverrides.v1"]`).  
**Dependencies:** System C (plus triggers from System A & System B).

---

### 3.17 Profile & Pedagogical Summary

**Frontend route:** `/profile`  
**Frontend components:** `frontend/components/account/account-views.tsx` (`ProfileView`), `frontend/components/account/pedagogical-profile-section.tsx`, `frontend/features/profile/profile.api.ts`

**What the student does:** Views account identity, pedagogical summary (evaluations completed, average score, calibrated mastery, strong/weak concepts, latest activity), edits `first_name` / `last_name` / `email`, edits academic profile (`birthDate`, `program`, `institution`, `semester`), changes password, or signs out.

**What the interface needs:**
- Current user (`GET /api/auth/me/` — live) + uploaded document count (`GET /api/documents/` — live).
- Pedagogical profile summary (`LearnerProfileSummary`).
- Account update (`PATCH /api/auth/me/`), academic profile persistence, and password change (`POST /api/auth/password/change/`).

**Required backend requests:**

| Action | HTTP Method | Endpoint | Purpose |
|---|---|---|---|
| Get current user | `GET` | `/api/auth/me/` | Display identity & prefill form |
| Update account details | `PATCH` | `/api/auth/me/` *(Proposed)* | Update `first_name`, `last_name`, `email` |
| Change password | `POST` | `/api/auth/password/change/` *(Proposed)* | Verify `current_password` and set `new_password` |
| Get/update academic profile | `GET` / `PATCH` | `/api/settings/` *(Proposed)* | Persist `birth_date`, `program`, `institution`, `semester` |
| Get pedagogical summary | `GET` | `/api/analytics/profile-summary/` *(Proposed)* | Populate `PedagogicalProfileSection` |
| Sign out | `POST` | `/api/auth/logout/` | End session |

**Example response (`PATCH /api/auth/me/` — proposed):**
```json
{
  "user": {
    "id": 7,
    "email": "clara.moreau@university.edu",
    "first_name": "Clara",
    "last_name": "Moreau"
  }
}
```

**Backend responsibilities:** Add `PATCH` to `MeView`, implement authenticated password change (keeping session valid via `update_session_auth_hash`), persist academic profile fields, and expose learner pedagogical summary from System C.  
**Current status:** Partially implemented (read identity & logout live; editing, password change, and pedagogical summary missing).  
**Dependencies:** Authentication, System C.

---

### 3.18 Account Settings

**Frontend route:** `/settings`  
**Frontend components:** `frontend/components/account/account-views.tsx` (`SettingsView`)

**What the student does:** Configures workspace and study preferences (`alwaysCitePages`, `lowMasteryAlerts`, `weeklyDigest`, `weeklyGoalHours`, `defaultQuizQuestions`), inspects session info, and views the backend integration matrix.

**What the interface needs:**
- Persistent per-user settings object (currently saved in `localStorage["athenia.preferences.v1"]`).

**Required backend requests:**

| Action | HTTP Method | Endpoint | Purpose |
|---|---|---|---|
| Get user preferences | `GET` | `/api/settings/` *(Proposed)* | Load study & notification preferences |
| Update user preferences | `PATCH` | `/api/settings/` *(Proposed)* | Save preference toggles & goals |

**Example response (`GET /api/settings/` — proposed):**
```json
{
  "birth_date": "2003-05-14",
  "program": "M.Sc. Computer Science",
  "institution": "FST",
  "semester": "Fall 2026",
  "always_cite_pages": true,
  "low_mastery_alerts": true,
  "weekly_digest": false,
  "weekly_goal_hours": 8,
  "default_quiz_questions": 8
}
```

**Backend responsibilities:** Create a `UserPreferences` / `StudentProfile` table linked `OneToOne` to `User` and expose `GET`/`PATCH /api/settings/`.  
**Current status:** Missing (`localStorage` only).  
**Dependencies:** Authentication / System C.

---

## 4. End-to-End User Actions and Workflows

### 4.1 Authentication & Session Restoration
1. App mounts → `AuthProvider` calls `GET /api/auth/me/` (`credentials: "include"`).
2. If `401`/`403` → user is unauthenticated; `RequireAuth` redirects to `/login?next=<path>`.
3. Student submits login form → `apiClient` ensures CSRF via `GET /api/auth/csrf/` → sends `POST /api/auth/login/` with `X-CSRFToken`.
4. Django sets HTTP-only `sessionid` cookie and returns `{ user }`.
5. On any later `401`/`403` from a protected API, `client.ts` dispatches `athenia:unauthorized`, clears query cache, and redirects to `/login` with a "Session expired" banner.

### 4.2 Document Upload, Extraction & RAG Indexing
1. Student drops a PDF on `/documents` or `/dashboard` → frontend validates `.pdf` extension and `<= 10 MB`.
2. Frontend calls `POST /api/documents/upload/` (`multipart/form-data`, `X-CSRFToken`) via `XMLHttpRequest` to track upload progress.
3. System A validates magic bytes (`%PDF`), stores `Document(status='pending')`, returns `201`.
4. **Gap to close:** System A should automatically trigger `ExtractionService.process_document()` and `IndexingService` asynchronously (moving `pending` → `processing` → `ready`), while the frontend polls `GET /api/documents/` every 4s.
5. Student can also manually click "Run RAG index" → `POST /api/documents/{id}/index/` (`409` if not extracted yet).

### 4.3 AI Tutor & Saved Summaries
1. Student opens `/workspace/{documentId}` → frontend fetches `GET /api/documents/{id}/` and binary PDF via `GET /api/documents/{id}/file/`.
2. Student highlights text or types a question (optionally enabling `Cite Page N`).
3. **Current live path:** Frontend calls `POST /api/documents/search/` (`{ document_id, query, page_range, top_k: 5 }`) and renders ranked raw passages + figure assets (`GET /api/documents/{id}/assets/{asset_id}`).
4. **Target full path:** Frontend calls `POST /api/ai/chat/` (or `/api/ai/transform/`) → System B invokes System A retrieval → generates grounded markdown answer with page citations + figure references → returns structured response.
5. Student clicks **Save draft** → `POST /api/summaries/` persists the summary for the Saved Summaries drawer.

### 4.4 Quiz Generation, Evaluation & Learner Model Update
1. Student configures quiz parameters on `/quizzes` → clicks **Generate Quiz** → `POST /api/quizzes/generate/`.
2. System B queries System A for document/concept chunks, generates grounded questions, stores quiz, returns quiz JSON (without exposing answers if strict mode is desired — *To confirm*).
3. Student completes questions on `/quizzes/session` and clicks **Submit Quiz** → `POST /api/quizzes/{id}/submit/`.
4. System B grades answers, computes `score`, `points_obtained`, `points_max`, builds `SystemBToCActivityPayload`, and sends it to System C.
5. System C updates concept mastery, observation count, confidence level, study recommendations, XP/streak/badges, and creates a `quiz_result` notification.
6. Frontend navigates to `/quizzes/results?attemptId={id}` and invalidates Analytics, Study Plan, Gamification, and Notifications queries.

### 4.5 Study Plan Execution
1. Student opens `/study-plan` → `GET /api/recommendations/`.
2. Student clicks **Mark complete** → `POST /api/study-plan/items/{id}/complete/` → System C updates plan progress + XP/streak.
3. Student clicks **Snooze** → `POST /api/study-plan/items/{id}/snooze/`.
4. Student adds a custom block → `POST /api/study-plan/blocks/`.

---

## 5. Centralized API Requirements Inventory

### 5.1 Existing Endpoints (Verified Live in `Backend/backend/`)

| # | Module | Frontend Interface | Action | Method | Endpoint | Backend System | Status |
|---|---|---|---|---|---|---|---|
| 1 | Auth | Login / Register / All mutations | Fetch CSRF token | `GET` | `/api/auth/csrf/` | Auth | **Live** |
| 2 | Auth | Register | Register & open session | `POST` | `/api/auth/register/` | Auth | **Live** |
| 3 | Auth | Login | Email/password sign-in | `POST` | `/api/auth/login/` | Auth | **Live** |
| 4 | Auth | Login / Register | Google ID token sign-in | `POST` | `/api/auth/google/` | Auth | **Live** *(needs `GOOGLE_OAUTH_CLIENT_ID`)* |
| 5 | Auth | AppShell / Profile / Settings | Restore current user | `GET` | `/api/auth/me/` | Auth | **Live** |
| 6 | Auth | Sidebar / Profile / Settings | End session | `POST` | `/api/auth/logout/` | Auth | **Live** |
| 7 | Documents | Dashboard / Documents / Workspace | List user documents (paginated) | `GET` | `/api/documents/` | System A | **Live** |
| 8 | Documents | Documents / Dashboard / Courses | Upload PDF (`<= 10 MB`) | `POST` | `/api/documents/upload/` | System A | **Live** |
| 9 | Documents | Documents / Workspace | Get document metadata | `GET` | `/api/documents/{id}/` | System A | **Live** |
| 10 | Documents | Documents / PDF Viewer | Download / stream PDF binary | `GET` | `/api/documents/{id}/file/` | System A | **Live** |
| 11 | Documents | AI Workspace | Stream extracted figure image | `GET` | `/api/documents/{id}/assets/{asset_id}` *(no trailing slash)* | System A | **Live** |
| 12 | Documents | Documents / Workspace | Build `pgvector` chunk index | `POST` | `/api/documents/{id}/index/` | System A | **Live** *(requires prior extraction)* |
| 13 | RAG | AI Tutor Panel | Semantic passage search | `POST` | `/api/documents/search/` | System A | **Live** |

### 5.2 Existing Endpoints Requiring Extension

| # | Module | Frontend Interface | Action | Method | Endpoint | Backend System | Status |
|---|---|---|---|---|---|---|---|
| 14 | Auth | Register | Store `birth_date` on signup | `POST` | `/api/auth/register/` | Auth | **Extend** *(optional `birth_date`)* |
| 15 | Documents | Documents / Upload | Auto-trigger extraction & indexing on upload + optional `course_id` | `POST` | `/api/documents/upload/` | System A | **Extend** |
| 16 | Documents | Documents / Dashboard | Return `file_size`, `page_count`, `course_id`, `is_indexed` in serializer | `GET` | `/api/documents/` & `/api/documents/{id}/` | System A | **Extend** |

### 5.3 Missing Endpoints Backend Must Develop

| # | Module | Frontend Interface | Action | Method | Endpoint | Backend System | Status |
|---|---|---|---|---|---|---|---|
| 17 | Auth | Profile | Update `first_name`, `last_name`, `email` | `PATCH` | `/api/auth/me/` | Auth | **Missing** |
| 18 | Auth | Profile | Change authenticated user password | `POST` | `/api/auth/password/change/` | Auth | **Missing** |
| 19 | Auth | Forgot Password | Request password reset email | `POST` | `/api/auth/password-reset/` | Auth | **Missing** |
| 20 | Auth | Reset Password | Confirm reset token & new password | `POST` | `/api/auth/password-reset/confirm/` | Auth | **Missing** |
| 21 | Settings | Profile / Settings | Get & update academic profile + study preferences | `GET` / `PATCH` | `/api/settings/` | Auth / System C | **Missing** |
| 22 | Documents | Documents | Delete document & cascade chunks/assets | `DELETE` | `/api/documents/{id}/` | System A | **Missing** |
| 23 | Documents | Documents / Courses | Update document metadata / assign `course_id` | `PATCH` | `/api/documents/{id}/` | System A | **Missing** |
| 24 | Courses | Courses / Dashboard / `⌘K` | List student courses + mastery rollups | `GET` | `/api/courses/` | System C + A | **Missing** |
| 25 | Courses | Courses | Create a new course | `POST` | `/api/courses/` | System C + A | **Missing** |
| 26 | AI Tutor | AI Workspace | Grounded AI Q&A with page citations | `POST` | `/api/ai/chat/` | System B (+ A) | **Missing** |
| 27 | AI Tutor | AI Workspace | Transform passage (`explain\|summarize\|simplify\|notes`) | `POST` | `/api/ai/transform/` | System B (+ A) | **Missing** |
| 28 | Summaries | Saved Summaries Drawer | List saved summaries | `GET` | `/api/summaries/` | System B | **Missing** |
| 29 | Summaries | AI Tutor / Drawer | Create saved summary | `POST` | `/api/summaries/` | System B | **Missing** |
| 30 | Summaries | Saved Summaries Drawer | Delete saved summary | `DELETE` | `/api/summaries/{id}/` | System B | **Missing** |
| 31 | Quizzes | Quiz Center | Generate calibrated quiz | `POST` | `/api/quizzes/generate/` | System B (+ A) | **Missing** |
| 32 | Quizzes | Quiz Runner | Submit answers, evaluate & notify System C | `POST` | `/api/quizzes/{id}/submit/` | System B → C | **Missing** |
| 33 | Quizzes | Evaluation History | List completed evaluations + KPIs | `GET` | `/api/quizzes/history/` | System B / C | **Missing** |
| 34 | Quizzes | Results / History Dialog | Get single attempt detailed corrections | `GET` | `/api/quizzes/attempts/{id}/` | System B / C | **Missing** |
| 35 | Analytics | Analytics / Dashboard / `⌘K` | List concept mastery & observations | `GET` | `/api/analytics/concepts/` | System C | **Missing** |
| 36 | Analytics | Analytics | Get weekly mastery trajectory | `GET` | `/api/analytics/mastery-history/` | System C | **Missing** |
| 37 | Analytics | Analytics / Dashboard | Get daily study time & activity feed | `GET` | `/api/analytics/study-activity/` | System C | **Missing** |
| 38 | Analytics | Profile | Get pedagogical profile summary | `GET` | `/api/analytics/profile-summary/` | System C | **Missing** |
| 39 | Knowledge Map | Knowledge Map | Get concept graph nodes, edges & bridges | `GET` | `/api/analytics/knowledge-graph/` | System C | **Missing** |
| 40 | Study Plan | Study Plan / Dashboard | Get prioritized recommendations & weekly objectives | `GET` | `/api/recommendations/` | System C | **Missing** |
| 41 | Study Plan | Study Plan | Mark study item complete | `POST` | `/api/study-plan/items/{id}/complete/` | System C | **Missing** |
| 42 | Study Plan | Study Plan | Snooze study item to tomorrow | `POST` | `/api/study-plan/items/{id}/snooze/` | System C | **Missing** |
| 43 | Study Plan | Study Plan | Create / delete custom study block | `POST` / `DELETE` | `/api/study-plan/blocks/` & `/{id}/` | System C | **Missing** |
| 44 | Study Plan | Study Plan Sidebar | Toggle weekly objective | `PATCH` | `/api/study-plan/objectives/{id}/` | System C | **Missing** |
| 45 | Gamification | Gamification / Dashboard | Get XP, level, streak, companion, badges, events | `GET` | `/api/gamification/summary/` | System C | **Missing** |
| 46 | Gamification | Companion Card | Perform companion action (`study\|train\|rest\|celebrate`) | `POST` | `/api/gamification/companion/act/` | System C | **Missing** |
| 47 | Notifications | Notifications / Topbar Bell | List notifications + unread count | `GET` | `/api/notifications/` | System C | **Missing** |
| 48 | Notifications | Notifications / Topbar Bell | Toggle read status | `PATCH` | `/api/notifications/{id}/read/` | System C | **Missing** |
| 49 | Notifications | Notifications / Topbar Bell | Mark all notifications read | `POST` | `/api/notifications/mark-all-read/` | System C | **Missing** |

### 5.4 Endpoints Needing Confirmation from Backend Team

| # | Module | Action | Proposed Endpoint | Open Question |
|---|---|---|---|---|
| 50 | Documents | Explicit extraction trigger (if not auto-run on upload) | `POST /api/documents/{id}/extract/` | Will upload auto-run extraction via background worker (Celery/thread), or should frontend trigger it? |
| 51 | AI Workspace | Server-persisted AI chat conversations | `GET /api/ai/conversations/?document_id={id}` | Should workspace chats persist in DB across devices or stay browser-session only? |
| 52 | AI Workspace | Sync PDF text highlights | `GET` / `POST` / `DELETE /api/documents/{id}/highlights/` | Should PDF highlights sync to DB or remain `localStorage`-only? |
| 53 | Documents | Trailing slash consistency on figure assets | `/api/documents/{id}/assets/{asset_id}` | Currently has **no trailing slash** unlike all other Django URLs; confirm whether to keep or normalize. |

---

## 6. Proposed Request & Response Formats for Missing Endpoints

> **Important:** All JSON contracts below are **proposed contracts** derived from the actual frontend TypeScript types (`frontend/types/*`, `frontend/features/*`). Uncertain fields are tagged `To confirm`. All mutating requests require `Cookie: sessionid=...; csrftoken=...` and header `X-CSRFToken: <token>`.

### 6.1 Profile Update (`PATCH /api/auth/me/`)

**A. Request:** `PATCH /api/auth/me/` — `Content-Type: application/json`, `X-CSRFToken`
```json
{
  "first_name": "Clara",
  "last_name": "Moreau",
  "email": "clara.moreau@university.edu"
}
```
**B. Response (`200 OK`):**
```json
{
  "user": {
    "id": 7,
    "email": "clara.moreau@university.edu",
    "first_name": "Clara",
    "last_name": "Moreau"
  }
}
```
**C. Explanation:** Frontend sends updated identity fields from `/profile`. Backend validates email uniqueness, updates `request.user`, and returns the updated `{ user }` object to refresh `AuthProvider`.

### 6.2 Password Change (`POST /api/auth/password/change/`)

**A. Request:** `POST /api/auth/password/change/` — `X-CSRFToken`
```json
{
  "current_password": "OldPassword123!",
  "new_password": "NewStrongPassword456!"
}
```
**B. Response (`200 OK`):**
```json
{
  "detail": "Password updated successfully."
}
```
**C. Explanation:** Backend checks `current_password`, runs Django `validate_password` on `new_password`, updates the password, calls `update_session_auth_hash(request, user)` so the user stays logged in, and returns `200` (or `400` with `{"errors": {"current_password": [...]}}`).

### 6.3 Password Reset (`POST /api/auth/password-reset/` & `/confirm/`)

**A. Request (`requestReset`):** `POST /api/auth/password-reset/`
```json
{ "email": "clara.moreau@university.edu" }
```
**B. Response (`200 OK`):**
```json
{ "detail": "If an account exists for this email, a recovery link has been sent." }
```
**A2. Request (`confirmReset`):** `POST /api/auth/password-reset/confirm/`
```json
{
  "token": "<signed-reset-token>",
  "password": "NewStrongPassword456!"
}
```
**B2. Response (`200 OK`):**
```json
{ "detail": "Your password has been reset. You can now sign in." }
```
**C. Explanation:** Frontend captures `token` from `/reset-password?token=...` and posts it with the new password. Backend verifies token validity/expiry and updates the user's password.

### 6.4 Document Delete & Update (`DELETE` / `PATCH /api/documents/{id}/`)

**A. Request (`DELETE`):** `DELETE /api/documents/{id}/` — `X-CSRFToken` (no body)  
**B. Response (`204 No Content`):** Empty body.

**A2. Request (`PATCH`):** `PATCH /api/documents/{id}/` — `X-CSRFToken`
```json
{
  "course_id": "cs229",
  "original_filename": "Lecture_08_Backpropagation.pdf"
}
```
*(Fields marked optional; `course_id` nullable — To confirm)*  
**B2. Response (`200 OK`):** Updated `DocumentDto` including `course_id`.  
**C. Explanation:** Replaces `localStorage["athenia.document.courseMap"]` and enables the existing `DeleteDocumentDialog` on `/documents`.

### 6.5 Courses (`GET` / `POST /api/courses/`)

**A. Request (`POST`):** `POST /api/courses/` — `X-CSRFToken`
```json
{
  "code": "CS 229",
  "title": "Machine Learning",
  "semester": "Fall 2026"
}
```
*(Field `semester`: To confirm)*  
**B. Response (`201 Created`):**
```json
{
  "id": "cs229",
  "code": "CS 229",
  "title": "Machine Learning",
  "semester": "Fall 2026",
  "document_count": 0,
  "concept_count": 0,
  "mastered_concepts": 0,
  "mastery": null,
  "last_activity": null
}
```
**C. Explanation:** Frontend displays course cards on `/courses` and `/dashboard`, and uses course IDs to organize documents and filter analytics/quizzes.

### 6.6 Grounded AI Tutor (`POST /api/ai/chat/` & `POST /api/ai/transform/`)

**A. Request (`chat`):** `POST /api/ai/chat/` — `X-CSRFToken`
```json
{
  "document_id": "11111111-1111-4111-8111-111111111111",
  "message": "Explain why gradients vanish in deep sigmoid networks.",
  "page_range": { "start": 12, "end": 12 },
  "conversation_id": null
}
```
*(`page_range` and `conversation_id` optional — To confirm)*

**A2. Request (`transform`):** `POST /api/ai/transform/` — `X-CSRFToken`
```json
{
  "document_id": "11111111-1111-4111-8111-111111111111",
  "action": "explain",
  "passage": "Repeated multiplication of layer Jacobians...",
  "page": 12
}
```
*(`action`: `"explain" | "summarize" | "simplify" | "notes"`)*

**B. Response (`200 OK`):**
```json
{
  "id": "msg_881",
  "answer": "In deep sigmoid networks, each layer multiplies the backpropagated gradient by at most 0.25...",
  "citations": [
    {
      "chunk_id": "chunk_0012",
      "page_start": 12,
      "page_end": 12,
      "section_title": "3.2 Jacobian Products",
      "excerpt": "Repeated multiplication of layer Jacobians...",
      "relevance_score": 0.94
    }
  ],
  "visual_assets": [
    {
      "asset_id": "33333333-3333-4333-8333-333333333333",
      "page": 12,
      "caption": "Figure 3.1: Gradient norm decay",
      "access_path": "/api/documents/11111111-1111-4111-8111-111111111111/assets/33333333-3333-4333-8333-333333333333"
    }
  ],
  "follow_ups": [
    "How do ReLU activations mitigate this?",
    "Quiz me on vanishing gradients"
  ]
}
```
**C. Explanation:** Frontend sends the student prompt + active `document_id`. System B calls System A search, synthesizes a grounded answer, and returns markdown + clickable `citations` (used to jump the PDF.js viewer to the exact page) + `visual_assets`.

### 6.7 Saved Summaries (`GET` / `POST /api/summaries/`, `DELETE /api/summaries/{id}/`)

**A. Request (`POST`):** `POST /api/summaries/` — `X-CSRFToken`
```json
{
  "document_id": "11111111-1111-4111-8111-111111111111",
  "title": "Backpropagation & Jacobian Products Summary",
  "content": "Key takeaways from pages 11–13...",
  "source_pages": [11, 12, 13]
}
```
**B. Response (`201 Created`):**
```json
{
  "id": "sum_42",
  "document_id": "11111111-1111-4111-8111-111111111111",
  "document_title": "Lecture_08_Backpropagation.pdf",
  "course_id": "cs229",
  "course_code": "CS 229",
  "title": "Backpropagation & Jacobian Products Summary",
  "content": "Key takeaways from pages 11–13...",
  "source_pages": [11, 12, 13],
  "created_at": "2026-12-04T19:30:00Z"
}
```
**C. Explanation:** Replaces `localStorage["athenia.savedSummaries.drafts.v1"]` in `SavedSummariesDrawer`.

### 6.8 Quiz Generation & Submission (`POST /api/quizzes/generate/`, `POST /api/quizzes/{id}/submit/`)

**A. Request (`generate`):** `POST /api/quizzes/generate/` — `X-CSRFToken`
```json
{
  "course_id": "cs229",
  "document_id": "11111111-1111-4111-8111-111111111111",
  "concept_ids": ["backprop", "vanishing-grad"],
  "count": 5,
  "difficulty": "exam",
  "types": ["single-qcm"]
}
```
*(Fields `difficulty`, `types`: To confirm)*

**A2. Request (`submit`):** `POST /api/quizzes/{id}/submit/` — `X-CSRFToken`
```json
{
  "answers": {
    "q1": "a",
    "q2": "c",
    "q3": "b",
    "q4": "a",
    "q5": "d"
  },
  "elapsed_seconds": 215
}
```
**B2. Response (`200 OK`):**
```json
{
  "attempt_id": "att_102",
  "quiz_id": "quiz_9f82a1",
  "score": 80,
  "correct_count": 4,
  "total_questions": 5,
  "elapsed_seconds": 215,
  "completed_at": "2026-12-04T19:15:00Z",
  "corrections": [
    {
      "question_id": "q1",
      "concept_id": "backprop",
      "selected_id": "a",
      "correct_id": "a",
      "is_correct": true,
      "points_obtained": 1,
      "points_max": 1,
      "explanation": "Sigmoid derivative peaks at 0.25, causing exponential decay.",
      "source": { "page": 12, "section": "3.2 Jacobian Products" }
    }
  ],
  "system_b_to_c_payload": {
    "user_id": "7",
    "activity_id": "att_102",
    "activity_type": "QCM",
    "score": 80,
    "total_questions": 5,
    "completed_at": "2026-12-04T19:15:00Z",
    "document_id": "11111111-1111-4111-8111-111111111111",
    "answers": [
      {
        "question_id": "q1",
        "concept_id": "backprop",
        "is_correct": true,
        "points_obtained": 1,
        "points_max": 1
      }
    ]
  }
}
```
**C. Explanation:** Frontend submits chosen option IDs and elapsed time. System B evaluates answers, emits `system_b_to_c_payload` to System C, and returns full corrections for `/quizzes/results`.

### 6.9 Study Plan Mutations, Companion Action & Notification Read

**Companion Action (`POST /api/gamification/companion/act/`):**
```json
// Request
{ "action": "study" } // "study" | "train" | "rest" | "celebrate"

// Response (200 OK)
{
  "companion": {
    "name": "Minerva",
    "mood": "focused",
    "energy": 78,
    "happiness": 90,
    "focus": 95,
    "message": "Focused and ready for your next chapter.",
    "last_interaction_at": "2026-12-05T14:00:00Z"
  }
}
```

**Notification Read (`PATCH /api/notifications/{id}/read/`):**
```json
// Request
{ "read": true }

// Response (200 OK)
{ "id": "notif_41", "read": true, "unread_count": 0 }
```

**Custom Study Block (`POST /api/study-plan/blocks/`):**
```json
// Request
{
  "title": "Review SVD Proofs",
  "course_id": "math240",
  "minutes": 30,
  "target_slot": "Tomorrow · 18:00",
  "mode": "workspace",
  "objective": "Verify low-rank approximation theorem"
}
```
*(Exact Study Plan mutation shapes: To confirm with System C owner.)*

---

## 7. Authentication Deep Dive

The frontend uses **Django `SessionAuthentication`** (`frontend/lib/api/client.ts` + `frontend/app/api/[...path]/route.ts`). **Do not switch to JWT without coordinating a frontend migration.**

| Action | Endpoint | Method | Cookies / Headers Required | Request Body | Response | Status |
|---|---|---|---|---|---|---|
| CSRF init | `/api/auth/csrf/` | `GET` | None | None | `200 { csrfToken }` + sets `csrftoken` cookie | **Complete** |
| Register | `/api/auth/register/` | `POST` | `csrftoken` + `X-CSRFToken` | `{ email, password, first_name?, last_name? }` | `201 { user }` + sets `sessionid` | **Complete** *(optional `birth_date`)* |
| Login | `/api/auth/login/` | `POST` | `csrftoken` + `X-CSRFToken` | `{ email, password }` | `200 { user }` + sets `sessionid`; `401 { error }` | **Complete** |
| Google OAuth | `/api/auth/google/` | `POST` | `csrftoken` + `X-CSRFToken` | `{ credential }` | `200 { user }` + sets `sessionid`; `503` if unconfigured | **Complete** *(needs env var)* |
| Current user / Session restore | `/api/auth/me/` | `GET` | `sessionid` | None | `200 { user }`; `403` if unauthenticated | **Complete** |
| Logout | `/api/auth/logout/` | `POST` | `sessionid`, `csrftoken`, `X-CSRFToken` | None | `200 { detail: "Logged out." }` | **Complete** |
| Profile edit | `/api/auth/me/` | `PATCH` | `sessionid`, `csrftoken`, `X-CSRFToken` | `{ first_name, last_name, email }` | `200 { user }` | **Missing** |
| Password change | `/api/auth/password/change/` | `POST` | `sessionid`, `csrftoken`, `X-CSRFToken` | `{ current_password, new_password }` | `200 { detail }` | **Missing** |
| Forgot password | `/api/auth/password-reset/` | `POST` | `csrftoken` + `X-CSRFToken` | `{ email }` | `200 { detail }` | **Missing** |
| Confirm reset | `/api/auth/password-reset/confirm/` | `POST` | `csrftoken` + `X-CSRFToken` | `{ token, password }` | `200 { detail }` | **Missing** |

**Important Proxy Detail:** `frontend/app/api/[...path]/route.ts` forwards cookies seamlessly on the same origin and rewrites `Origin` / `Referer` to `BACKEND_URL` so Django's `CsrfViewMiddleware` passes without requiring `django-cors-headers` in development. In production, configure `SESSION_COOKIE_SECURE=1`, `CSRF_COOKIE_SECURE=1`, and `CSRF_TRUSTED_ORIGINS`.

---

## 8. System A Integration Notes (`apps/A_RAG/documents`)

Verified directly from `Backend/backend/apps/A_RAG/documents/`:

- **What already works well:**
  - Strict per-user ownership isolation (`owner=request.user`, returns `404` for non-owned docs).
  - PDF validation (`<= 10 MB`, `.pdf` extension, non-empty, `%PDF` magic bytes).
  - Paginated list (`page`, `page_size` up to 100), single retrieve, PDF binary stream, figure asset stream (`X-Content-Type-Options: nosniff`), `pgvector` indexing (`384`-dim `paraphrase-multilingual-MiniLM-L12-v2`), and top-k semantic search with visual asset enrichment.
- **Gaps blocking full frontend UX:**
  1. **No automatic extraction on upload:** `DocumentUploadView` saves `status='pending'` and never invokes `ExtractionService.process_document()`. Documents stay `pending` forever unless extracted manually in a shell, causing `POST /api/documents/{id}/index/` to return `409 Document is not extracted yet.`
  2. **No `DELETE /api/documents/{id}/`:** `DocumentViewSet` is a `ReadOnlyModelViewSet`.
  3. **No `PATCH /api/documents/{id}/` or `course_id` FK:** Document-to-course assignment is currently stuck in `localStorage`.
  4. **Missing metadata in `DocumentResponseSerializer`:** Frontend benefits from `file_size`, `page_count`, `course_id`, `is_indexed`, and `chunk_count`.
  5. **URL inconsistency:** `/api/documents/<uuid>/assets/<uuid>` has **no trailing slash**, whereas all other endpoints end with `/`. Frontend matches this exact path in `documentsApi.assetUrl()`.

---

## 9. System B Integration Notes (Generation & Evaluation)

No HTTP views exist for System B yet in `Backend/backend/`. The frontend expects System B to own:
- Grounded AI chat (`POST /api/ai/chat/`) and passage transforms (`POST /api/ai/transform/`), calling System A's `DocumentSearchView` / retrieval service internally.
- Saved summaries CRUD (`/api/summaries/`).
- Quiz generation (`POST /api/quizzes/generate/`) grounded in selected documents/concepts.
- Quiz evaluation (`POST /api/quizzes/{id}/submit/`), detailed correction retrieval (`/api/quizzes/attempts/{id}/`), and emitting the standardized `SystemBToCActivityPayload` to System C.

---

## 10. System C Integration Notes (Learner Model, Recommendations, Gamification, Notifications)

No HTTP views exist for System C yet in `Backend/backend/`. The frontend expects System C to own:
- **Learner Model & Analytics:** Concept mastery (`0–100` or `null`), observation counts, epistemic confidence (`< 3` observations = `unknown` / `insufficient`), weekly mastery history, daily study minutes, activity feed, pedagogical profile summary, and knowledge graph (nodes + cross-course bridges).
- **Recommendations & Study Plan:** Prioritized study actions (`high | medium | diagnostic`), weekly objectives, completion/snooze mutations, and custom study blocks.
- **Gamification:** Authoritative XP ledger, levels (1–5), daily streak + 7-day cadence, Minerva companion state & actions, and badges (8+ achievements across 5 categories).
- **Notifications:** 9-category event feed with read/unread state.
- **Zero-History Honesty:** For a brand-new student with 0 quizzes/sessions, System C endpoints must return valid empty arrays / `null` mastery / `0 XP` / `level 1` so the frontend renders honest onboarding states without errors.

---

## 11. System B → System C Communication Contract

The frontend already validates this exact PFA specification payload in `frontend/types/system-b-to-c.ts` (and displays it in the Evaluation History Correction Dialog):

```ts
export type ActivityType = "QCM";

export interface SystemBToCActivityPayload {
  user_id: string;
  activity_id: string;
  activity_type: ActivityType;
  score: number;              // 0..100
  total_questions: number;    // >= 1
  completed_at: string;       // ISO-8601 datetime with timezone offset
  document_id: string;
  answers: Array<{
    question_id: string;
    concept_id: string;
    is_correct: boolean;
    points_obtained: number;  // 0 <= points_obtained <= points_max
    points_max: number;       // > 0
  }>;
}
```

### Step-by-Step Ownership

| Step | Owner | Action |
|---|---|---|
| 1 | **Frontend** | Submits student answers via `POST /api/quizzes/{id}/submit/`. |
| 2 | **System B** | Grades each answer against ground truth, computes `score` (0–100) and per-question `points_obtained` / `points_max`. |
| 3 | **System B → System C** | Emits `SystemBToCActivityPayload` internally (Django signal / direct service call / async task — *To confirm*) immediately after grading. |
| 4 | **System C** | Updates `observations` and `accuracy` for every `concept_id`, recomputes mastery state & epistemic confidence, awards XP/streak/badges, and creates a `quiz_result` notification. |
| 5 | **System C** | Recomputes prioritized study recommendations based on updated concept gaps. |
| 6 | **Frontend** | Displays graded corrections on `/quizzes/results` and invalidates cached Analytics, Knowledge Map, Study Plan, Gamification, and Notifications queries. |

---

## 12. Frontend Mock & Local Data Audit

Every non-backend data source currently used in `frontend/`:

| Interface | Data | Current Source | Required Backend Integration |
|---|---|---|---|
| **Login / Register** | User session & identity | **Real Backend API** (`/api/auth/*`) | Already live |
| **Register / Profile** | `birthDate`, `program`, `institution`, `semester` | `localStorage["athenia.preferences.v1"]` | `POST /api/auth/register/` (optional) + `GET`/`PATCH /api/settings/` |
| **Settings** | Study & AI preferences (`weeklyGoalHours`, toggles) | `localStorage["athenia.preferences.v1"]` | `GET` / `PATCH /api/settings/` |
| **Documents / Workspace** | Document list, upload, PDF bytes, RAG search, figure assets | **Real Backend API** (`/api/documents/*`) | Add `DELETE`, `PATCH`, auto-extraction |
| **Documents / Courses** | Document-to-course assignment | `localStorage["athenia.document.courseMap"]` | `PATCH /api/documents/{id}/` (`course_id`) |
| **Courses** | Course cards, concept rollups | Static mock (`frontend/mocks/learning.ts`) | `GET` / `POST /api/courses/` |
| **AI Workspace** | Chat conversation messages | `sessionStorage["athenia.workspace.chat.{docId}"]` | `POST /api/ai/chat/` + optional conversation persistence |
| **AI Workspace** | PDF text highlights | `localStorage["athenia.workspace.highlights.{docId}"]` | Optional highlights sync (*To confirm*) |
| **AI Workspace (Demo)** | Demo CS 229 responses | Static fixture (`features/ai/demo-document.ts`) | Keep as demo fallback; real docs use `POST /api/ai/chat/` |
| **Saved Summaries** | Course summary drafts | `localStorage["athenia.savedSummaries.drafts.v1"]` | `GET` / `POST /api/summaries/`, `DELETE /api/summaries/{id}/` |
| **Quiz Center / Runner** | Generated questions & active session | Local `question-bank.ts` + `sessionStorage["athenia.quiz.activeSession.v1"]` | `POST /api/quizzes/generate/` |
| **Quiz Results / History** | Completed attempts, scores, corrections | `localStorage["athenia.quiz.completedAttempts.v1"]` + 4 preview samples | `POST /api/quizzes/{id}/submit/`, `GET /api/quizzes/history/`, `GET /api/quizzes/attempts/{id}/` |
| **Quiz Results** | "Add to Study Plan" concept queue | `localStorage["athenia.quiz.studyPlanConcepts.v1"]` | Sync with System C Study Plan API |
| **Analytics** | Concept mastery, 6-week history, daily minutes, activity | Static mocks (`mocks/learning.ts`, `mocks/learning-extra.ts`) | `GET /api/analytics/concepts/`, `/mastery-history/`, `/study-activity/` |
| **Knowledge Map** | Concept nodes, edges, cross-course bridges | Static mocks (`mocks/learning-extra.ts`) | `GET /api/analytics/knowledge-graph/` |
| **Study Plan** | Recommendations, completions, snoozes, custom blocks, objectives | Static mocks + `localStorage["athenia:study-plan:v1"]` | `GET /api/recommendations/` + `/api/study-plan/*` mutations |
| **Gamification** | XP, level, streak, badges, Minerva companion state | Static mocks (`mocks/gamification.ts`) + React `useState` | `GET /api/gamification/summary/`, `POST /api/gamification/companion/act/` |
| **Notifications** | 9-category notification feed & read/unread state | Static mocks (`mocks/notifications.ts`) + `localStorage["athenia.notifications.readOverrides.v1"]` | `GET /api/notifications/`, `PATCH /api/notifications/{id}/read/`, `POST /api/notifications/mark-all-read/` |
| **Profile (Pedagogical)** | Total evaluations, avg score, strong/weak concepts | Static mocks (`mocks/learning.ts`) + hardcoded counts | `GET /api/analytics/profile-summary/` |
| **App UI State** | Sidebar collapse (`athenia.sidebar.collapsed`), Demo/Zero-history toggle (`athenia.learnerDataMode.v1`) | `localStorage` | Purely client-side UI preference (no backend needed) |

---

## 13. Workflow Diagrams

### 13.1 Authentication & Session Flow

```mermaid
flowchart TD
    A["Student opens protected route"] --> B["Next.js proxy checks sessionid cookie"]
    B -->|Missing| C["Redirect to /login?next=..."]
    B -->|Present| D["AuthProvider calls GET /api/auth/me/"]
    C --> E["Student submits credentials"]
    E --> F["GET /api/auth/csrf/ -> POST /api/auth/login/"]
    F --> G["Django sets HTTP-only sessionid cookie"]
    G --> H["Redirect to /dashboard"]
    D -->|200 OK| I["Render authenticated workspace"]
    D -->|401/403| C
```

### 13.2 Document Upload, Extraction & RAG Indexing Flow

```mermaid
flowchart TD
    A["Student uploads PDF (<= 10 MB)"] --> B["POST /api/documents/upload/"]
    B --> C["System A validates & stores Document"]
    C --> D["Background Extraction (MinerU)"]
    D --> E["Text blocks & figures saved"]
    E --> F["Chunking & pgvector Indexing"]
    F --> G["Document status = ready"]
    G --> H["Frontend polling detects ready & opens PDF.js viewer"]
```

### 13.3 AI Tutor & Source-Grounded Citation Flow

```mermaid
flowchart TD
    A["Student asks question in /workspace/[id]"] --> B["POST /api/ai/chat/ (doc_id, query, page_range)"]
    B --> C["System A retrieves top-k chunks & visual assets"]
    C --> D["System B generates grounded answer with page citations"]
    D --> E["Frontend renders answer, citation chips & figure previews"]
    E --> F["Student clicks [p.12] chip -> PDF.js jumps to page 12"]
    E --> G["Student clicks Save draft -> POST /api/summaries/"]
```

### 13.4 Quiz Generation, Evaluation & System B → System C Flow

```mermaid
flowchart TD
    A["Student configures quiz on /quizzes"] --> B["POST /api/quizzes/generate/"]
    B --> C["System B pulls chunks from System A & generates QCMs"]
    C --> D["Student answers quiz on /quizzes/session"]
    D --> E["POST /api/quizzes/{id}/submit/"]
    E --> F["System B grades answers & builds SystemBToCActivityPayload"]
    F --> G["System C updates concept mastery & confidence"]
    G --> H["System C updates recommendations, XP, streak & notifications"]
    H --> I["Frontend renders /quizzes/results & refreshes Analytics"]
```

### 13.5 Study Plan & Recommendations Flow

```mermaid
flowchart TD
    A["Student opens /study-plan"] --> B["GET /api/recommendations/"]
    B --> C["System C returns prioritized blocks & weekly objectives"]
    C --> D["Student completes or snoozes a block"]
    D --> E["POST /api/study-plan/items/{id}/complete/ or /snooze/"]
    E --> F["System C persists state & updates weekly progress"]
    F --> G["Frontend refreshes study plan & dashboard KPIs"]
```

---

## 14. Prioritized Backend Implementation Roadmap

### Priority 1 — Core Learning Loop (Must Have First)
1. **System A:** Auto-trigger extraction & indexing on `POST /api/documents/upload/` (or provide explicit `/extract/`), plus `DELETE /api/documents/{id}/`.
2. **System B:** `POST /api/ai/chat/` and `POST /api/ai/transform/` (grounded answers with page citations + figure assets).
3. **System B:** `POST /api/quizzes/generate/` and `POST /api/quizzes/{id}/submit/` (server grading + System B → C payload emission).
4. **System B/C:** `GET /api/quizzes/history/` and `GET /api/quizzes/attempts/{id}/`.

### Priority 2 — Learning Intelligence (System C Core)
5. **System C + A:** `GET` / `POST /api/courses/` and `PATCH /api/documents/{id}/` (`course_id` assignment).
6. **System C:** `GET /api/analytics/concepts/`, `GET /api/analytics/mastery-history/`, `GET /api/analytics/study-activity/`, `GET /api/analytics/profile-summary/`.
7. **System C:** `GET /api/analytics/knowledge-graph/`.
8. **System C:** `GET /api/recommendations/` and `/api/study-plan/*` mutations (complete, snooze, custom blocks, weekly objectives).

### Priority 3 — Engagement & Retention (UX Features)
9. **System C:** `GET /api/gamification/summary/` and `POST /api/gamification/companion/act/`.
10. **System C:** `GET /api/notifications/`, `PATCH /api/notifications/{id}/read/`, `POST /api/notifications/mark-all-read/`.

### Priority 4 — Account Completeness & Polish
11. **System B:** Saved Summaries CRUD (`GET` / `POST /api/summaries/`, `DELETE /api/summaries/{id}/`).
12. **Auth:** `PATCH /api/auth/me/`, `POST /api/auth/password/change/`, `POST /api/auth/password-reset/`, `POST /api/auth/password-reset/confirm/`.
13. **Auth / System C:** `GET` / `PATCH /api/settings/` (academic profile + `birth_date` + study preferences).

---

## 15. Open Questions & Contracts to Confirm with Backend Team

1. **Document extraction pipeline:** Will `POST /api/documents/upload/` run MinerU extraction + `pgvector` indexing asynchronously (Celery/Django-Q/thread), or should the frontend call a separate `POST /api/documents/{id}/extract/` endpoint?
2. **Document metadata fields:** Can `DocumentResponseSerializer` include `file_size`, `page_count`, `course_id`, and `is_indexed`?
3. **Quiz answer visibility:** On `POST /api/quizzes/generate/`, should `correctId` and `explanation` be omitted until `POST /api/quizzes/{id}/submit/` (recommended for exam integrity; Note: `/quizzes/session` has an "Instant check" toggle that would either need a per-question check endpoint or client-side mode)?
4. **System B → System C transport:** Will System B call System C synchronously in-process (same Django project) or asynchronously via a task queue? (Frontend needs to know if Analytics/Gamification updates are immediately ready right after `POST /api/quizzes/{id}/submit/` returns.)
5. **Workspace chat & PDF highlights persistence:** Should AI workspace chat history and PDF text highlights remain browser-only (`sessionStorage` / `localStorage`) for the PFA scope, or should backend add persistence endpoints?
6. **Figure asset trailing slash:** `/api/documents/<uuid>/assets/<uuid>` currently omits a trailing slash. Confirm whether it stays as-is.
7. **Google OAuth production config:** Confirm `GOOGLE_OAUTH_CLIENT_ID` (backend) and `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (frontend) will be provisioned for demo/deployment.
