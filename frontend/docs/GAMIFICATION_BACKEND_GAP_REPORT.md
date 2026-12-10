# Athenia — Gamification Backend API Gap Report

This document specifies the exact Django backend models, endpoints, JSON contracts, calculation rules, and security/idempotency constraints required to connect Athenia's redesigned Gamification & Virtual Companion experience to real per-user persistence.

---

## 1. Current Backend Audit

Inspected `Backend/backend/backend_django_server/urls.py` and `Backend/backend/apps/`:

| Area | Current Status | Notes |
| --- | --- | --- |
| `/api/auth/` | Implemented | Django `SessionAuthentication` + CSRF (`sessionid` cookie) |
| `/api/documents/` | Implemented | System A — PDF upload, MinerU extraction, RAG indexing & search |
| `/api/generation/` | Implemented | System B — Grounded summaries & explanations |
| `/api/quizzes/` | Implemented | System B — Quiz generation, instant check, submission & history |
| `/api/learning/` | Implemented | System C — Learner profile (`/profile/`) & recommendations (`/recommendations/`) |
| `/api/gamification/*` | **Missing** | No Django app, models, or routes exist yet |

**Frontend Readiness**:
- `frontend/features/gamification/gamification.api.ts` already calls `/api/gamification/summary/` and `/api/gamification/companion/action/` via the same-origin Django proxy.
- While the backend returns `404`/`501`, the UI renders an honest `0 XP / Lv. 1` baseline with an intentional onboarding state (`"Your learning journey starts here."`) and never fabricates progress.
- Once these endpoints are deployed, the frontend automatically switches to live verified data with zero frontend code changes.

---

## 2. Required Django Models (`apps/C_LEARNER/gamification/` or `apps/C_LEARNER/learner/`)

All models MUST be scoped to `user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)` and enforce `request.user` ownership on every query.

1. **`UserGamificationProfile`** (1:1 with `User`)
   - `user`: `OneToOneField(User)`
   - `total_xp`: `PositiveIntegerField(default=0)`
   - `level`: `PositiveSmallIntegerField(default=1)`
   - `current_streak`: `PositiveIntegerField(default=0)`
   - `longest_streak`: `PositiveIntegerField(default=0)`
   - `daily_goal_minutes`: `PositiveSmallIntegerField(default=45)`
   - `last_qualifying_date`: `DateField(null=True, blank=True)`
   - `updated_at`: `DateTimeField(auto_now=True)`

2. **`XpTransaction`** (immutable append-only ledger)
   - `id`: `UUIDField(primary_key=True)`
   - `user`: `ForeignKey(User)`
   - `source`: `CharField` (`"quiz" | "study_session" | "daily_goal" | "streak_milestone"`)
   - `label`: `CharField(max_length=255)`
   - `amount`: `PositiveIntegerField`
   - `reference_id`: `CharField(max_length=128)` (e.g. `attempt_id`, `session_id`, or `YYYY-MM-DD` for daily goal)
   - `created_at`: `DateTimeField(auto_now_add=True)`
   - **Idempotency Constraint**: `UniqueConstraint(fields=["user", "source", "reference_id"], name="uniq_user_xp_event")` — prevents duplicate XP from retried requests.

3. **`DailyStudyLog`** (per-user, per-calendar-day study record)
   - `user`: `ForeignKey(User)`
   - `date`: `DateField`
   - `minutes_studied`: `PositiveIntegerField(default=0)`
   - `qualifying_activities`: `PositiveSmallIntegerField(default=0)`
   - `goal_met`: `BooleanField(default=False)`
   - **Constraint**: `UniqueConstraint(fields=["user", "date"])`

4. **`UserBadge`** (per-user achievement progress & unlock record)
   - `user`: `ForeignKey(User)`
   - `badge_code`: `SlugField` (matches catalog IDs below)
   - `progress_current`: `PositiveIntegerField(default=0)`
   - `progress_target`: `PositiveIntegerField`
   - `unlocked`: `BooleanField(default=False)`
   - `unlocked_at`: `DateTimeField(null=True, blank=True)`
   - **Constraint**: `UniqueConstraint(fields=["user", "badge_code"])`

5. **`CompanionState`** (1:1 with `User`)
   - `user`: `OneToOneField(User)`
   - `name`: `CharField(default="Minerva")`
   - `species`: `CharField(default="Scholar Owl")`
   - `mood`: `CharField` (`"focused" | "energized" | "resting" | "celebrating" | "curious"`)
   - `energy`: `PositiveSmallIntegerField(default=100)` (0–100)
   - `happiness`: `PositiveSmallIntegerField(default=100)` (0–100)
   - `focus`: `PositiveSmallIntegerField(default=100)` (0–100)
   - `last_interaction_at`: `DateTimeField(null=True, blank=True)`

---

## 3. Required API Endpoints

All endpoints require `IsAuthenticated` (`SessionAuthentication` + `X-CSRFToken` for `POST`).

| Method | Endpoint | Purpose | Priority |
| --- | --- | --- | --- |
| `GET` | `/api/gamification/summary/` | Full `GamificationSnapshot` for `/gamification` and Dashboard strip | **P1 (Required)** |
| `GET` | `/api/gamification/history/` | Paginated `XpTransaction[]` ledger | P2 |
| `GET` | `/api/gamification/achievements/` | Full `BadgeDto[]` list with server-computed progress | P2 |
| `GET` | `/api/gamification/streak/` | `StreakState` with Mon–Sun `WeeklyStreakDay[]` | P2 |
| `GET` | `/api/gamification/companion/` | Current `CompanionState` | P2 |
| `POST` | `/api/gamification/companion/action/` | Persist `"encourage" \| "rest" \| "celebrate"` mood/interaction | P3 |

### `GET /api/gamification/summary/` — Expected Response (`200 OK`)

Matches `GamificationSnapshot` in `frontend/types/gamification.ts`:

```json
{
  "completedActivitiesCount": 4,
  "xp": {
    "totalXp": 185,
    "level": 1,
    "levelTitle": "Hatchling Scribe",
    "currentLevelXp": 0,
    "nextLevelXp": 250,
    "transactions": [
      {
        "id": "tx-uuid",
        "source": "quiz",
        "label": "Stochastic Processes Quiz (80%)",
        "amount": 40,
        "createdAt": "2026-12-10T18:30:00Z",
        "referenceId": "attempt-uuid"
      }
    ]
  },
  "streak": {
    "currentStreak": 2,
    "longestStreak": 5,
    "dailyGoalMinutes": 45,
    "todayMinutes": 30,
    "week": [
      {
        "dayShort": "Mon",
        "dateIso": "2026-12-07",
        "minutesStudied": 45,
        "goalMinutes": 45,
        "status": "completed"
      }
    ]
  },
  "companion": {
    "name": "Minerva",
    "species": "Scholar Owl",
    "level": 1,
    "title": "Hatchling Scribe",
    "mood": "focused",
    "energy": 88,
    "happiness": 90,
    "focus": 92,
    "message": "Two consecutive days logged. Keep your momentum steady.",
    "lastInteractionAt": "2026-12-10T18:35:00Z"
  },
  "badges": [
    {
      "id": "badge-first-evaluation",
      "title": "First Evaluation",
      "description": "Completed a concept-grounded quiz to begin calibrating your learner model.",
      "category": "assessment",
      "requirement": "Complete 1 concept quiz",
      "icon": "award",
      "unlocked": true,
      "unlockedAt": "2026-12-10T18:30:00Z",
      "progressCurrent": 1,
      "progressTarget": 1
    }
  ],
  "recentEvents": []
}
```

### `POST /api/gamification/companion/action/`

- **Request**: `{ "action": "encourage" | "rest" | "celebrate" }`
- **Response (`200 OK`)**: `{ "companion": CompanionState, "message": "Optional status note" }`
- **Security rule**: Companion actions MUST **never** award XP or advance streaks.

---

## 4. Server-Side Calculation & Progression Rules

### A. XP Calculation Rules (Server-Side Only)
| Event | Source Key | Base XP | Idempotency `reference_id` |
| --- | --- | --- | --- |
| Quiz submitted (`POST /api/quizzes/<id>/submit/`) | `quiz` | `40 XP` (+`15 XP` bonus if score ≥ 85%) | `attempt_id` |
| Verified study session (≥ 25 min active reading/AI Q&A) | `study_session` | `25 XP` | `session_id` |
| Daily study goal met (`minutes_studied >= daily_goal_minutes`) | `daily_goal` | `20 XP` | `YYYY-MM-DD` |
| Streak milestone (3, 7, 14, 30 consecutive days) | `streak_milestone` | `50 XP` | `streak-{days}-{YYYY-MM-DD}` |

### B. Level & Companion Evolution Curve
| Level | Title | Min XP | Companion Visual Insignia |
| --- | --- | --- | --- |
| 1 | Hatchling Scribe | `0` | Signal Dot Crest |
| 2 | Archive Fledgling | `250` | Scroll Emblem |
| 3 | Lantern Scholar | `600` | Scholar Spectacles & Lantern Ring |
| 4 | Gilded Savant | `1200` | Geometric Laurel Crown |
| 5 | Aegis Luminary | `2200` | Concentric Astrolabe Halo |

### C. Streak Calculation Rules
- Opening the app or refreshing `/gamification` **never** increments a streak.
- A day counts as qualifying only when at least one verified `quiz` submission or ≥ 15 min `study_session` is logged in `DailyStudyLog`.
- If `last_qualifying_date == today - 1 day`, increment `current_streak`; if `last_qualifying_date < today - 1 day`, reset `current_streak = 1`; update `longest_streak = max(longest_streak, current_streak)`.

### D. Achievement Unlock Rules
Evaluated atomically inside the same DB transaction as XP/activity recording:
1. `badge-first-evaluation` — `completed_quizzes >= 1`
2. `badge-seven-day-cadence` — `longest_streak >= 7`
3. `badge-archive-curator` — `ready_documents >= 3`
4. `badge-lantern-scholar` — `total_xp >= 600`
5. `badge-concept-authority` — concepts with `mastery >= 0.80` and `observations >= 3` `>= 5`
6. `badge-precision-analyst` — quizzes with `score >= 85` `>= 4`
7. `badge-deep-focus-scholar` — study sessions ≥ 30 min `>= 10`
8. `badge-cross-course-synthesis` — distinct courses with ≥ 1 calibrated concept `>= 3`

### E. Integration Hooks with Existing Endpoints
- **`POST /api/quizzes/<id>/submit/`** (`apps/B_GENERATION/quizzes/views.py`): after scoring and sending the System B → System C payload, call `gamification_service.record_quiz_completion(user=request.user, attempt=attempt)` inside `transaction.atomic()`.
- **`POST /api/documents/<id>/index/` / upload ready**: call `gamification_service.sync_document_badges(user=request.user)`.
