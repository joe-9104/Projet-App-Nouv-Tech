"""
Real student gamification engine for System C (Athenia).

Computes XP, level progression, Monday-Sunday weekly cadence, streaks,
8 academic milestone badges, recent events, and companion state strictly
from the authenticated student's verified PostgreSQL records across:
  - System A: Document (uploaded & indexed PDFs)
  - System B: QuizAttempt & GenerationRequest (quizzes, AI explanations & summaries)
  - System C: LearningObservation (calibrated mastery & cross-course evidence)
"""
from __future__ import annotations

from collections import defaultdict
from datetime import date, datetime, timedelta
from typing import Any

from django.utils import timezone

from apps.A_RAG.documents.models import Document
from apps.B_GENERATION.generation.models import GenerationRequest
from apps.B_GENERATION.quizzes.models import QuizAttempt
from apps.C_LEARNER.learner.models import LearningObservation

DAILY_GOAL_MINUTES = 45
XP_QUIZ = 40
XP_STUDY_SESSION = 25
XP_DAILY_GOAL = 20
XP_STREAK_MILESTONE = 50
STREAK_MILESTONES = (3, 7, 14)

LEVEL_TIERS = [
    (1, 'Hatchling Scribe', 0),
    (2, 'Archive Fledgling', 250),
    (3, 'Lantern Scholar', 600),
    (4, 'Gilded Savant', 1200),
    (5, 'Aegis Luminary', 2200),
]

DAY_SHORTS = ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun')

ENCOURAGEMENT_MESSAGES = [
    'Short, focused study sessions compound faster than last-minute cramming. Pick one concept and master it cleanly.',
    'Every missed question in a quiz narrows down exactly what to review next. Clarity comes from testing, not just rereading.',
    'Consistency beats intensity. Even twenty uninterrupted minutes with your course PDFs moves your understanding forward.',
    'Active recall builds lasting memory. Open your AI workspace, ask one sharp question, and trace it back to the source page.',
]


def _iso(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    if timezone.is_naive(dt):
        dt = timezone.make_aware(dt, timezone.get_current_timezone())
    return dt.isoformat()


def _local_date(dt: datetime) -> date:
    if timezone.is_naive(dt):
        dt = timezone.make_aware(dt, timezone.get_current_timezone())
    return timezone.localtime(dt).date()


def _level_info(total_xp: int) -> tuple[int, str, int, int]:
    current_level, current_title, current_min = LEVEL_TIERS[0]
    next_min = LEVEL_TIERS[1][2]
    for idx, (lvl, title, min_xp) in enumerate(LEVEL_TIERS):
        if total_xp >= min_xp:
            current_level = lvl
            current_title = title
            current_min = min_xp
            if idx + 1 < len(LEVEL_TIERS):
                next_min = LEVEL_TIERS[idx + 1][2]
            else:
                next_min = min_xp + 1000
    return current_level, current_title, current_min, next_min


def _compute_streaks(active_days: set[date], today: date) -> tuple[int, int, dict[int, date]]:
    if not active_days:
        return 0, 0, {}

    sorted_days = sorted(active_days)
    longest = 0
    run = 0
    prev: date | None = None
    milestone_dates: dict[int, date] = {}

    for d in sorted_days:
        if prev is not None and (d - prev).days == 1:
            run += 1
        else:
            run = 1
        if run > longest:
            longest = run
        for m in STREAK_MILESTONES:
            if run >= m and m not in milestone_dates:
                milestone_dates[m] = d
        prev = d

    # Current streak is active if the user studied today or yesterday
    current = 0
    cursor: date | None = None
    if today in active_days:
        cursor = today
    elif (today - timedelta(days=1)) in active_days:
        cursor = today - timedelta(days=1)

    while cursor is not None and cursor in active_days:
        current += 1
        cursor = cursor - timedelta(days=1)

    return current, longest, milestone_dates


def build_gamification_snapshot(user) -> dict[str, Any]:
    now = timezone.localtime(timezone.now())
    today = now.date()

    # 1. Completed quizzes (System B)
    completed_attempts = list(
        QuizAttempt.objects.filter(
            owner=user,
            status__in=[QuizAttempt.Status.SUBMITTED, QuizAttempt.Status.CORRECTED],
        )
        .select_related('activity')
        .order_by('submitted_at', 'started_at')
    )

    # 2. Ready course documents (System A)
    ready_docs = list(
        Document.objects.filter(owner=user, status=Document.Status.READY).order_by('created_at')
    )

    # 3. AI Study interactions (System B summaries & explanations)
    study_requests = list(
        GenerationRequest.objects.filter(
            owner=user,
            kind__in=[GenerationRequest.Kind.SUMMARY, GenerationRequest.Kind.EXPLANATION],
            status=GenerationRequest.Status.SUCCEEDED,
        ).order_by('created_at')
    )

    # 4. Calibrated concept mastery observations (System C)
    valid_observations = list(
        LearningObservation.objects.filter(student=user, is_valid=True)
        .select_related('concept')
        .order_by('completed_at', 'id')
    )

    # --- Compute per-day study minutes & XP ledger ---
    minutes_by_day: dict[date, int] = defaultdict(int)
    day_last_dt: dict[date, datetime] = {}
    transactions: list[dict[str, Any]] = []

    high_score_quizzes: list[datetime] = []
    quiz_timestamps: list[datetime] = []

    for attempt in completed_attempts:
        ts = attempt.submitted_at or attempt.started_at
        d = _local_date(ts)
        quiz_timestamps.append(ts)

        score_val = float(attempt.score) if attempt.score is not None else 0.0
        max_val = float(attempt.max_score) if attempt.max_score is not None and float(attempt.max_score) > 0 else 100.0
        pct = round((score_val / max_val) * 100) if max_val != 100.0 else round(score_val)
        pct = max(0, min(100, pct))
        if pct >= 85:
            high_score_quizzes.append(ts)

        if attempt.duration_seconds and attempt.duration_seconds > 0:
            est_minutes = max(5, min(90, round(attempt.duration_seconds / 60)))
        else:
            est_minutes = 15

        minutes_by_day[d] += est_minutes
        if d not in day_last_dt or ts > day_last_dt[d]:
            day_last_dt[d] = ts

        title = attempt.activity.title if attempt.activity_id else 'Concept Quiz'
        transactions.append({
            'id': f'xp-quiz-{attempt.id}',
            'source': 'quiz',
            'label': f'{title} ({pct}%)',
            'amount': XP_QUIZ,
            'createdAt': _iso(ts),
            'referenceId': str(attempt.id),
        })

    # Group AI study requests & document indexing into focused study blocks per day
    study_blocks_by_day: dict[date, list[tuple[datetime, str]]] = defaultdict(list)
    for req in study_requests:
        d = _local_date(req.created_at)
        label_kind = 'Course summary' if req.kind == GenerationRequest.Kind.SUMMARY else 'AI explanation'
        study_blocks_by_day[d].append((req.created_at, label_kind))
        minutes_by_day[d] += 10
        if d not in day_last_dt or req.created_at > day_last_dt[d]:
            day_last_dt[d] = req.created_at

    for doc in ready_docs:
        d = _local_date(doc.created_at)
        study_blocks_by_day[d].append((doc.created_at, f'Indexed {doc.original_filename}'))
        minutes_by_day[d] += 15
        if d not in day_last_dt or doc.created_at > day_last_dt[d]:
            day_last_dt[d] = doc.created_at

    focused_session_dates: list[datetime] = []
    for d in sorted(study_blocks_by_day.keys()):
        entries = study_blocks_by_day[d]
        last_ts, first_label = entries[-1]
        focused_session_dates.append(last_ts)
        detail = (
            f'Focused study session · {first_label}'
            if len(entries) == 1
            else f'Focused study session · {len(entries)} course activities'
        )
        transactions.append({
            'id': f'xp-study-{d.isoformat()}',
            'source': 'study_session',
            'label': detail,
            'amount': XP_STUDY_SESSION,
            'createdAt': _iso(last_ts),
        })

    # Daily goal XP (+20 XP for each day reaching >= 45 min)
    for d in sorted(minutes_by_day.keys()):
        mins = minutes_by_day[d]
        if mins >= DAILY_GOAL_MINUTES:
            ts = day_last_dt.get(d, timezone.now())
            transactions.append({
                'id': f'xp-goal-{d.isoformat()}',
                'source': 'daily_goal',
                'label': f'Daily study goal completed ({mins} / {DAILY_GOAL_MINUTES} min)',
                'amount': XP_DAILY_GOAL,
                'createdAt': _iso(ts),
            })

    # Streaks & streak milestones (+50 XP at 3, 7, 14 days)
    active_days = {d for d, mins in minutes_by_day.items() if mins > 0}
    current_streak, longest_streak, milestone_dates = _compute_streaks(active_days, today)

    for milestone, m_date in sorted(milestone_dates.items()):
        ts = day_last_dt.get(
            m_date,
            timezone.make_aware(datetime.combine(m_date, datetime.min.time().replace(hour=18))),
        )
        transactions.append({
            'id': f'xp-streak-{milestone}',
            'source': 'streak_milestone',
            'label': f'{milestone}-day study streak milestone reached',
            'amount': XP_STREAK_MILESTONE,
            'createdAt': _iso(ts),
        })

    # Sort transactions newest-first and compute verified total XP
    transactions.sort(key=lambda t: t['createdAt'] or '', reverse=True)
    total_xp = sum(int(t['amount']) for t in transactions)
    level, level_title, current_level_xp, next_level_xp = _level_info(total_xp)

    # --- Build honest Monday-Sunday week calendar ---
    monday = today - timedelta(days=today.weekday())
    first_activity_day = min(active_days) if active_days else None
    week: list[dict[str, Any]] = []
    for idx in range(7):
        day_date = monday + timedelta(days=idx)
        mins = minutes_by_day.get(day_date, 0)
        if day_date > today:
            status = 'upcoming'
        elif day_date == today:
            status = 'completed' if mins >= DAILY_GOAL_MINUTES else 'today'
        else:
            if mins >= DAILY_GOAL_MINUTES:
                status = 'completed'
            elif mins > 0:
                status = 'partial'
            elif first_activity_day is not None and day_date >= first_activity_day:
                status = 'missed'
            else:
                status = 'upcoming'

        week.append({
            'dayShort': DAY_SHORTS[idx],
            'dateIso': day_date.isoformat(),
            'minutesStudied': mins,
            'goalMinutes': DAILY_GOAL_MINUTES,
            'status': status,
        })

    today_minutes = minutes_by_day.get(today, 0)

    # --- Concept Mastery & Cross-Course Metrics (System C) ---
    concept_obs: dict[int, list[LearningObservation]] = defaultdict(list)
    course_obs: dict[str, list[LearningObservation]] = defaultdict(list)
    for obs in valid_observations:
        concept_obs[obs.concept_id].append(obs)
        course_key = (obs.document_id or '').strip()
        if course_key:
            course_obs[course_key].append(obs)

    high_mastery_unlock_dates: list[datetime] = []
    for obs_list in concept_obs.values():
        if len(obs_list) >= 3:
            correct = sum(1 for o in obs_list if o.is_correct)
            if (correct / len(obs_list)) >= 0.80:
                high_mastery_unlock_dates.append(obs_list[-1].completed_at)
    high_mastery_unlock_dates.sort()

    calibrated_course_dates: list[datetime] = []
    for obs_list in course_obs.values():
        if len(obs_list) >= 3:
            calibrated_course_dates.append(obs_list[2].completed_at)
    calibrated_course_dates.sort()

    # Count focused study days with >= 30 min (or total focused study blocks)
    deep_focus_days = sorted(
        day_last_dt[d] for d, mins in minutes_by_day.items() if mins >= 30 and d in day_last_dt
    )

    # --- 8 Academic Badges ---
    seven_day_unlocked = longest_streak >= 7
    seven_day_at = (
        _iso(day_last_dt.get(milestone_dates[7]))
        if seven_day_unlocked and 7 in milestone_dates
        else None
    )

    first_eval_unlocked = len(quiz_timestamps) >= 1
    first_eval_at = _iso(quiz_timestamps[0]) if first_eval_unlocked else None

    curator_unlocked = len(ready_docs) >= 3
    curator_at = _iso(ready_docs[2].created_at) if curator_unlocked else None

    lantern_unlocked = total_xp >= 600
    lantern_at = transactions[0]['createdAt'] if lantern_unlocked and transactions else None

    authority_unlocked = len(high_mastery_unlock_dates) >= 5
    authority_at = _iso(high_mastery_unlock_dates[4]) if authority_unlocked else None

    precision_unlocked = len(high_score_quizzes) >= 4
    precision_at = _iso(high_score_quizzes[3]) if precision_unlocked else None

    deep_focus_unlocked = len(deep_focus_days) >= 10
    deep_focus_at = _iso(deep_focus_days[9]) if deep_focus_unlocked else None

    cross_course_unlocked = len(calibrated_course_dates) >= 3
    cross_course_at = _iso(calibrated_course_dates[2]) if cross_course_unlocked else None

    badges = [
        {
            'id': 'badge-seven-day-cadence',
            'title': 'Seven-Day Cadence',
            'description': 'Sustained a full seven-day study rhythm without breaking momentum.',
            'category': 'consistency',
            'requirement': 'Maintain a 7-day study streak',
            'icon': 'flame',
            'unlocked': seven_day_unlocked,
            'unlockedAt': seven_day_at,
            'progressCurrent': min(longest_streak, 7),
            'progressTarget': 7,
        },
        {
            'id': 'badge-first-evaluation',
            'title': 'First Evaluation',
            'description': 'Completed a concept-grounded quiz to begin calibrating your learner model.',
            'category': 'assessment',
            'requirement': 'Complete 1 concept quiz',
            'icon': 'award',
            'unlocked': first_eval_unlocked,
            'unlockedAt': first_eval_at,
            'progressCurrent': min(len(quiz_timestamps), 1),
            'progressTarget': 1,
        },
        {
            'id': 'badge-archive-curator',
            'title': 'Archive Curator',
            'description': 'Built a structured personal library by indexing course readings for grounded study.',
            'category': 'exploration',
            'requirement': 'Upload and index 3 course documents',
            'icon': 'compass',
            'unlocked': curator_unlocked,
            'unlockedAt': curator_at,
            'progressCurrent': min(len(ready_docs), 3),
            'progressTarget': 3,
        },
        {
            'id': 'badge-lantern-scholar',
            'title': 'Lantern Scholar',
            'description': 'Guided Athena to Evolution Stage 3 through consistent verified academic effort.',
            'category': 'progress',
            'requirement': 'Earn 600 total XP',
            'icon': 'sparkles',
            'unlocked': lantern_unlocked,
            'unlockedAt': lantern_at,
            'progressCurrent': min(total_xp, 600),
            'progressTarget': 600,
        },
        {
            'id': 'badge-concept-authority',
            'title': 'Concept Authority',
            'description': 'Demonstrated reliable comprehension across multiple core syllabus topics.',
            'category': 'mastery',
            'requirement': 'Reach High Mastery (≥80%, ≥3 observations) in 5 concepts',
            'icon': 'brain',
            'unlocked': authority_unlocked,
            'unlockedAt': authority_at,
            'progressCurrent': min(len(high_mastery_unlock_dates), 5),
            'progressTarget': 5,
        },
        {
            'id': 'badge-precision-analyst',
            'title': 'Precision Analyst',
            'description': 'Maintained high accuracy across repeated concept evaluations.',
            'category': 'assessment',
            'requirement': 'Score 85% or higher on 4 quizzes',
            'icon': 'target',
            'unlocked': precision_unlocked,
            'unlockedAt': precision_at,
            'progressCurrent': min(len(high_score_quizzes), 4),
            'progressTarget': 4,
        },
        {
            'id': 'badge-deep-focus-scholar',
            'title': 'Deep Focus Scholar',
            'description': 'Dedicated uninterrupted study blocks to reading and synthesis.',
            'category': 'consistency',
            'requirement': 'Complete 10 focused study sessions (≥30 min)',
            'icon': 'shield',
            'unlocked': deep_focus_unlocked,
            'unlockedAt': deep_focus_at,
            'progressCurrent': min(len(deep_focus_days), 10),
            'progressTarget': 10,
        },
        {
            'id': 'badge-cross-course-synthesis',
            'title': 'Cross-Course Synthesis',
            'description': 'Developed calibrated mastery evidence across multiple academic subjects.',
            'category': 'mastery',
            'requirement': 'Calibrate mastery across 3 distinct courses',
            'icon': 'book',
            'unlocked': cross_course_unlocked,
            'unlockedAt': cross_course_at,
            'progressCurrent': min(len(calibrated_course_dates), 3),
            'progressTarget': 3,
        },
    ]

    # --- Recent Milestone Events ---
    recent_events: list[dict[str, Any]] = []
    if level >= 2 and transactions:
        recent_events.append({
            'id': f'evt-level-{level}',
            'kind': 'level_up',
            'title': f'Athena evolved to {level_title}',
            'detail': f'Reached Level {level} with {total_xp:,} verified XP.',
            'occurredAt': transactions[0]['createdAt'],
        })
    for b in badges:
        if b['unlocked'] and b['unlockedAt']:
            recent_events.append({
                'id': f"evt-{b['id']}",
                'kind': 'badge_unlocked',
                'title': f"{b['title']} unlocked",
                'detail': b['requirement'],
                'occurredAt': b['unlockedAt'],
            })
    for m, m_date in sorted(milestone_dates.items(), reverse=True):
        ts = day_last_dt.get(m_date)
        if ts:
            recent_events.append({
                'id': f'evt-streak-{m}',
                'kind': 'streak_milestone',
                'title': f'{m}-day study streak milestone',
                'detail': f'Sustained {m} consecutive study days.',
                'occurredAt': _iso(ts),
            })
    recent_events.sort(key=lambda e: e['occurredAt'] or '', reverse=True)

    # --- Virtual Companion State ---
    completed_activities_count = len(completed_attempts) + len(ready_docs) + len(study_requests)
    unlocked_count = sum(1 for b in badges if b['unlocked'])
    last_interaction = transactions[0]['createdAt'] if transactions else None

    if completed_activities_count == 0:
        mood = 'curious'
        energy, happiness, focus = 100, 100, 100
        message = (
            'Your learning journey starts here. Complete a quiz or upload a course PDF '
            'to begin earning verified XP and evolving together.'
        )
    else:
        energy = min(100, 62 + min(38, today_minutes))
        happiness = min(100, 65 + unlocked_count * 5 + min(15, current_streak * 3))
        focus = min(100, 68 + min(32, len(completed_attempts) * 4 + len(ready_docs) * 3))
        if today_minutes >= DAILY_GOAL_MINUTES:
            mood = 'celebrating'
            message = (
                f'Daily study goal complete ({today_minutes} min today) and {total_xp:,} verified XP! '
                f'You have unlocked {unlocked_count}/8 academic milestones.'
            )
        elif today_minutes > 0:
            rem = DAILY_GOAL_MINUTES - today_minutes
            mood = 'focused'
            message = (
                f'Strong momentum with {total_xp:,} verified XP. {rem} more focused minutes today '
                f'completes your {DAILY_GOAL_MINUTES}-minute daily target.'
            )
        else:
            mood = 'energized' if current_streak > 0 else 'curious'
            message = (
                f'Welcome back! You have {total_xp:,} verified XP across {completed_activities_count} '
                f'learning activities. Start a quick quiz or PDF session to log today’s cadence.'
            )

    companion = {
        'name': 'Athena',
        'species': 'Scholar Owl',
        'level': level,
        'title': level_title,
        'mood': mood,
        'energy': energy,
        'happiness': happiness,
        'focus': focus,
        'message': message,
        'lastInteractionAt': last_interaction,
    }

    return {
        'xp': {
            'totalXp': total_xp,
            'level': level,
            'levelTitle': level_title,
            'currentLevelXp': current_level_xp,
            'nextLevelXp': next_level_xp,
            'transactions': transactions[:25],
        },
        'streak': {
            'currentStreak': current_streak,
            'longestStreak': longest_streak,
            'dailyGoalMinutes': DAILY_GOAL_MINUTES,
            'todayMinutes': today_minutes,
            'week': week,
        },
        'companion': companion,
        'badges': badges,
        'recentEvents': recent_events[:10],
        'completedActivitiesCount': completed_activities_count,
    }


def apply_companion_action(user, action: str) -> dict[str, Any]:
    snapshot = build_gamification_snapshot(user)
    companion = dict(snapshot['companion'])
    now_iso = _iso(timezone.now())
    companion['lastInteractionAt'] = now_iso

    unlocked = [b for b in snapshot['badges'] if b['unlocked']]
    total_xp = snapshot['xp']['totalXp']

    if action == 'encourage':
        idx = (user.id + snapshot['completedActivitiesCount']) % len(ENCOURAGEMENT_MESSAGES)
        companion['mood'] = 'focused'
        companion['message'] = ENCOURAGEMENT_MESSAGES[idx]
        note = 'Study encouragement delivered'
    elif action == 'rest':
        companion['mood'] = 'resting'
        companion['message'] = (
            'Taking a quiet study break. Short pauses consolidate memory between focused learning blocks.'
        )
        note = 'Athena is resting cleanly'
    elif action == 'celebrate':
        if unlocked or total_xp > 0:
            companion['mood'] = 'celebrating'
            if unlocked:
                companion['message'] = (
                    f'Celebrating "{unlocked[0]["title"]}" and {total_xp:,} verified XP! '
                    f'Keep your academic momentum going.'
                )
            else:
                companion['message'] = (
                    f'Celebrating {total_xp:,} verified XP across your completed learning activities!'
                )
            note = 'Verified progress celebrated'
        else:
            companion['mood'] = 'curious'
            companion['message'] = (
                'Complete your first quiz or upload a PDF to unlock a real milestone worth celebrating together.'
            )
            note = 'Ready for your first milestone'
    else:
        companion['mood'] = 'focused'
        note = 'Ready to train'

    return {
        'companion': companion,
        'message': note,
    }
