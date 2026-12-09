# Athenia — Backend API Endpoint Implementation Checklist

> **Companion document to:** `frontend/docs/BACKEND_INTEGRATION_REPORT.md`  
> **Usage:** Backend teammates (Auth, System A, System B, System C) can track endpoint implementation, CSRF/auth verification, and frontend handoff directly in this checklist.

---

## Global Requirements (Apply to All Endpoints)

- [ ] **Authentication:** Use Django `SessionAuthentication` (`sessionid` HTTP-only cookie). All non-auth endpoints must enforce `IsAuthenticated` and isolate data strictly to `request.user`.
- [ ] **CSRF:** All mutating endpoints (`POST`, `PUT`, `PATCH`, `DELETE`) must accept `X-CSRFToken` via Django `CsrfViewMiddleware`.
- [ ] **Error format:** Return JSON using `{"error": "..."}`, `{"detail": "..."}`, or `{"errors": {"field": ["..."]}}` so `frontend/lib/api/errors.ts` displays inline errors automatically.
- [ ] **Zero-history safety:** Endpoints for Analytics, History, Study Plan, Gamification, and Notifications must return valid empty/zero structures (`[]`, `null`, `0`) for newly registered students.

---

## Already Implemented Endpoints (Verified Live)

| Done | System | Method | Endpoint | Frontend Consumer(s) | Notes |
|---|---|---|---|---|---|
| [x] | Auth | `GET` | `/api/auth/csrf/` | `lib/api/client.ts` | Live — sets `csrftoken` cookie |
| [x] | Auth | `POST` | `/api/auth/register/` | `app/(auth)/register/page.tsx` | Live — optional `birth_date` extension |
| [x] | Auth | `POST` | `/api/auth/login/` | `app/(auth)/login/page.tsx` | Live |
| [x] | Auth | `POST` | `/api/auth/google/` | `features/auth/google-button.tsx` | Live — requires `GOOGLE_OAUTH_CLIENT_ID` |
| [x] | Auth | `GET` | `/api/auth/me/` | `features/auth/auth-provider.tsx` | Live |
| [x] | Auth | `POST` | `/api/auth/logout/` | `components/layout/sidebar.tsx`, `account-views.tsx` | Live |
| [x] | System A | `GET` | `/api/documents/` | `document-library.tsx`, `student-dashboard.tsx`, `command-palette.tsx` | Live — extend with `file_size`, `page_count`, `course_id`, `is_indexed` |
| [x] | System A | `POST` | `/api/documents/upload/` | `upload-dialog.tsx`, `document-library.tsx` | Live — needs auto-extraction trigger + optional `course_id` |
| [x] | System A | `GET` | `/api/documents/{id}/` | `document-drawer.tsx`, `study-workspace-shell.tsx` | Live |
| [x] | System A | `GET` | `/api/documents/{id}/file/` | `pdf-viewer.tsx`, `document-library.tsx` | Live |
| [x] | System A | `GET` | `/api/documents/{id}/assets/{asset_id}` | `ai-tutor-panel.tsx` | Live *(no trailing slash)* |
| [x] | System A | `POST` | `/api/documents/{id}/index/` | `document-library.tsx`, `workspace-picker.tsx` | Live — returns `409` if not extracted yet |
| [x] | System A | `POST` | `/api/documents/search/` | `features/ai/use-rag-tutor.ts` | Live — raw semantic passages + visual assets |

---

## Priority 1 — Core Learning Loop (Required First)

| Done | System | Method | Endpoint | Purpose | Frontend File to Wire |
|---|---|---|---|---|---|
| [ ] | System A | `POST` | `/api/documents/upload/` *(extend)* | Auto-run MinerU extraction + `pgvector` indexing asynchronously after upload (or expose `POST /api/documents/{id}/extract/`) | `features/documents/use-documents.ts` |
| [ ] | System A | `DELETE` | `/api/documents/{id}/` | Delete document and cascade chunks, extracted data, and figure assets | `features/documents/documents.api.ts` (`remove`) |
| [ ] | System B (+ A) | `POST` | `/api/ai/chat/` | Grounded AI explanation using System A chunks + page citations + visual assets | `features/ai/ai.api.ts` (`chat`) |
| [ ] | System B (+ A) | `POST` | `/api/ai/transform/` | Transform selected passage (`explain`, `summarize`, `simplify`, `notes`) | `features/ai/ai.api.ts` (`transform`) |
| [ ] | System B (+ A) | `POST` | `/api/quizzes/generate/` | Generate calibrated QCMs grounded in document/course/concepts | `features/quizzes/quizzes.api.ts` (`generate`) |
| [ ] | System B → C | `POST` | `/api/quizzes/{id}/submit/` | Grade answers server-side, return corrections, emit `SystemBToCActivityPayload` to System C | `features/quizzes/quizzes.api.ts` (`submit`) |
| [ ] | System B / C | `GET` | `/api/quizzes/history/` | List completed evaluation attempts + summary KPIs | `features/quizzes/quizzes.api.ts` (`history`) |
| [ ] | System B / C | `GET` | `/api/quizzes/attempts/{id}/` | Return full question-by-question corrections for Results & History dialog | `components/quizzes/quiz-results-client.tsx`, `quiz-history-view.tsx` |

---

## Priority 2 — Learning Intelligence (System C Core)

| Done | System | Method | Endpoint | Purpose | Frontend File to Wire |
|---|---|---|---|---|---|
| [ ] | System C + A | `GET` | `/api/courses/` | List student courses with document counts & mastery rollups | `features/courses/courses.api.ts` (`list`) |
| [ ] | System C + A | `POST` | `/api/courses/` | Create a new course collection | `features/courses/courses.api.ts` (`create`) |
| [ ] | System A | `PATCH` | `/api/documents/{id}/` | Assign `course_id` or update document metadata (replaces `athenia.document.courseMap`) | `features/documents/documents.api.ts` |
| [ ] | System C | `GET` | `/api/analytics/concepts/` | Concept mastery, observations, confidence (`<3` obs = `unknown`), strong/weak | `features/analytics/analytics.api.ts` (`concepts`) |
| [ ] | System C | `GET` | `/api/analytics/mastery-history/` | Weekly mastery progression (global + per course) | `features/analytics/analytics.api.ts` (`masteryHistory`) |
| [ ] | System C | `GET` | `/api/analytics/study-activity/` | Mon–Sun study minutes + recent activity feed | `components/analytics/study-activity-section.tsx`, `student-dashboard.tsx` |
| [ ] | System C | `GET` | `/api/analytics/profile-summary/` | Pedagogical profile summary for `/profile` | `components/account/pedagogical-profile-section.tsx` |
| [ ] | System C | `GET` | `/api/analytics/knowledge-graph/` | Concept nodes, edges, and cross-course bridge notes | `features/analytics/analytics.api.ts` (`knowledgeGraph`) |
| [ ] | System C | `GET` | `/api/recommendations/` | Prioritized study recommendations & weekly objectives | `features/recommendations/recommendations.api.ts` (`list`) |
| [ ] | System C | `POST` | `/api/study-plan/items/{id}/complete/` | Mark study plan item completed | `features/recommendations/use-study-plan.ts` |
| [ ] | System C | `POST` | `/api/study-plan/items/{id}/snooze/` | Snooze study plan item until tomorrow | `features/recommendations/use-study-plan.ts` |
| [ ] | System C | `POST` / `DELETE` | `/api/study-plan/blocks/` & `/{id}/` | Create / delete custom student study blocks | `features/recommendations/use-study-plan.ts` |
| [ ] | System C | `PATCH` | `/api/study-plan/objectives/{id}/` | Toggle weekly objective checkbox | `features/recommendations/use-study-plan.ts` |

---

## Priority 3 — Engagement & Retention (Gamification & Notifications)

| Done | System | Method | Endpoint | Purpose | Frontend File to Wire |
|---|---|---|---|---|---|
| [ ] | System C | `GET` | `/api/gamification/summary/` | Authoritative XP, level, streak, 7-day cadence, Minerva companion state, badges, recent events | `features/gamification/gamification.api.ts` (`getSummary`) |
| [ ] | System C | `POST` | `/api/gamification/companion/act/` | Persist companion interaction (`study`, `train`, `rest`, `celebrate`) | `features/gamification/gamification.api.ts` (`performCompanionAction`) |
| [ ] | System C | `GET` | `/api/notifications/` | List notifications + `unread_count` across 9 categories | `features/notifications/notifications.api.ts` (`list`) |
| [ ] | System C | `PATCH` | `/api/notifications/{id}/read/` | Toggle read/unread status for a single notification | `features/notifications/notifications.api.ts` (`setRead`) |
| [ ] | System C | `POST` | `/api/notifications/mark-all-read/` | Mark all notifications read for `request.user` | `features/notifications/notifications.api.ts` (`markAllRead`) |

---

## Priority 4 — Account Completeness & Saved Summaries

| Done | System | Method | Endpoint | Purpose | Frontend File to Wire |
|---|---|---|---|---|---|
| [ ] | System B | `GET` | `/api/summaries/` | List saved course summaries | `features/summaries/summaries.api.ts` (`list`) |
| [ ] | System B | `POST` | `/api/summaries/` | Persist a saved summary (`document_id`, `title`, `content`, `source_pages`) | `features/summaries/summaries.api.ts` (`create`) |
| [ ] | System B | `DELETE` | `/api/summaries/{id}/` | Delete a saved summary | `features/summaries/summaries.api.ts` (`remove`) |
| [ ] | Auth | `PATCH` | `/api/auth/me/` | Update `first_name`, `last_name`, `email` | `features/profile/profile.api.ts` (`updateMe`) |
| [ ] | Auth | `POST` | `/api/auth/password/change/` | Authenticated password change (preserving session) | `features/profile/profile.api.ts` (`changePassword`) |
| [ ] | Auth | `POST` | `/api/auth/password-reset/` | Send password recovery email | `features/auth/password.api.ts` (`requestReset`) |
| [ ] | Auth | `POST` | `/api/auth/password-reset/confirm/` | Confirm reset token and set new password | `features/auth/password.api.ts` (`confirmReset`) |
| [ ] | Auth / C | `GET` / `PATCH` | `/api/settings/` | Persist academic profile (`birth_date`, `program`, `institution`, `semester`) & study preferences | `components/account/account-views.tsx` |

---

## Optional / To Confirm with Team

- [ ] **System A:** Add `file_size`, `page_count`, `course_id`, `is_indexed`, `chunk_count` to `DocumentResponseSerializer`.
- [ ] **System B:** Decide whether workspace chat history (`GET /api/ai/conversations/?document_id={id}`) should persist in DB or stay browser-session only.
- [ ] **System A:** Decide whether PDF text highlights (`GET/POST/DELETE /api/documents/{id}/highlights/`) should persist in DB or stay `localStorage`-only.
- [ ] **System B → C:** Confirm whether `SystemBToCActivityPayload` delivery is synchronous (immediately reflected when `/submit/` returns) or async.
- [ ] **Auth:** Configure `GOOGLE_OAUTH_CLIENT_ID`, `SESSION_COOKIE_SECURE=1`, `CSRF_COOKIE_SECURE=1`, and `CSRF_TRUSTED_ORIGINS` for production deployment.
