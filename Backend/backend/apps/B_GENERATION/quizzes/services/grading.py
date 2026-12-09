"""Tentatives et correction : enregistre le detail de chaque reponse et previent le System C."""
import logging
from dataclasses import asdict
from datetime import timezone as dt_timezone
from decimal import Decimal

from django.db import transaction
from django.db.models import Max
from django.utils import timezone

from apps.B_GENERATION.generation.learner_contracts import concept_id_for
from apps.B_GENERATION.generation.services.profile import get_profile_provider, get_profile_sink

from ..models import AnswerResult, AttemptAnswer, QuizActivity, QuizAttempt

logger = logging.getLogger(__name__)


class SubmissionError(ValueError):
    """Reponses soumises invalides (question ou choix inconnus, doublons...)."""


def _to_int(value):
    if isinstance(value, bool):
        return value
    if isinstance(value, str) and value.strip().lstrip('-').isdigit():
        return int(value)
    return value


def _normalize_answers(answers):
    """Accepte la liste [{"question_id", "choice_ids"}] ou le dictionnaire {question_id: choice_id | [choice_ids]}."""
    if isinstance(answers, dict):
        answers = [
            {'question_id': qid, 'choice_ids': ids if isinstance(ids, list) else [] if ids in (None, '') else [ids]}
            for qid, ids in answers.items()
        ]
    if not isinstance(answers, list):
        raise SubmissionError('"answers" doit etre une liste de {"question_id": ..., "choice_ids": [...]} ou un dictionnaire {question_id: choice_id}')
    normalized = []
    for item in answers:
        if not isinstance(item, dict):
            raise SubmissionError('Chaque reponse doit etre un objet {"question_id": ..., "choice_ids": [...]}')
        ids = item.get('choice_ids', [])
        normalized.append({
            'question_id': _to_int(item.get('question_id')),
            'choice_ids': [_to_int(i) for i in ids] if isinstance(ids, list) else ids,
        })
    return normalized


def _parse_answers(activity, answers):
    questions = {q.id: q for q in activity.questions.prefetch_related('choices')}
    answers = _normalize_answers(answers)
    parsed = {}
    for item in answers:
        if not isinstance(item, dict):
            raise SubmissionError('Chaque reponse doit etre un objet {"question_id": ..., "choice_ids": [...]}')
        qid, ids = item.get('question_id'), item.get('choice_ids', [])
        if isinstance(qid, bool) or not isinstance(qid, int) or qid not in questions:
            raise SubmissionError(f'Question inconnue dans ce quiz: {qid!r}')
        if qid in parsed:
            raise SubmissionError(f'Question {qid} repondue plusieurs fois')
        if not isinstance(ids, list) or any(isinstance(i, bool) or not isinstance(i, int) for i in ids):
            raise SubmissionError(f'"choice_ids" de la question {qid} doit etre une liste d\'entiers')
        valid_ids = {c.id for c in questions[qid].choices.all()}
        if not set(ids) <= valid_ids:
            raise SubmissionError(f'Un choix n\'appartient pas a la question {qid}')
        if questions[qid].question_type == 'single' and len(set(ids)) > 1:
            raise SubmissionError(f'La question {qid} n\'accepte qu\'un seul choix')
        parsed[qid] = sorted(set(ids))
    return questions, parsed


def check_answer(activity: QuizActivity, question_id, choice_ids):
    """Verification immediate d'une question (sans creer de tentative ni toucher au profil).

    Revele la bonne reponse : a n'utiliser que pour l'option "instant check" du frontend.
    """
    question = activity.questions.prefetch_related('choices', 'sources').filter(pk=_to_int(question_id)).first()
    if question is None:
        raise SubmissionError(f'Question inconnue dans ce quiz: {question_id!r}')
    ids = [_to_int(i) for i in (choice_ids or [])]
    valid = {c.id for c in question.choices.all()}
    if any(isinstance(i, bool) or not isinstance(i, int) or i not in valid for i in ids):
        raise SubmissionError(f'Un choix n\'appartient pas a la question {question.id}')
    if question.question_type == 'single' and len(set(ids)) > 1:
        raise SubmissionError(f'La question {question.id} n\'accepte qu\'un seul choix')
    expected = sorted(c.id for c in question.choices.all() if c.is_correct)
    selected = sorted(set(ids))
    passage = question.sources.order_by('rank').first()
    return {
        'question_id': question.id,
        'is_correct': bool(selected) and selected == expected,
        'correct_choice_ids': expected,
        'correct_id': str(expected[0]) if expected else None,
        'explanation': question.explanation,
        'source': {'page': passage.page_start, 'section': passage.chapter} if passage else None,
    }


def submit_attempt(activity: QuizActivity, owner, answers, sink=None, provider=None,
                   duration_seconds=None, flagged_question_ids=None):
    """Cree une tentative, corrige, enregistre les resultats detailles et notifie le System C.

    Chaque question du quiz recoit un resultat ; une question sans reponse compte comme fausse.
    Renvoie le contrat officiel System B -> C (score en %, answers...) enrichi de : attempt_number, points,
    max_points, results (corrections expliquees) et profile_after (profil apres la tentative).
    """
    questions, parsed = _parse_answers(activity, answers)
    flagged = sorted({q for q in (_to_int(i) for i in (flagged_question_ids or [])) if q in questions})
    now = timezone.now()
    answer_items, results = [], []

    with transaction.atomic():
        number = (activity.attempts.filter(owner=owner).aggregate(m=Max('attempt_number'))['m'] or 0) + 1
        attempt = QuizAttempt.objects.create(
            activity=activity, owner=owner, attempt_number=number,
            status=QuizAttempt.Status.SUBMITTED, submitted_at=now,
            duration_seconds=duration_seconds, flagged_question_ids=flagged,
        )
        score = Decimal('0')
        for question in sorted(questions.values(), key=lambda q: q.position):
            selected = parsed.get(question.id, [])
            expected = sorted(c.id for c in question.choices.all() if c.is_correct)
            is_correct = bool(selected) and selected == expected
            points = Decimal('1') if is_correct else Decimal('0')
            score += points
            source_refs = list(question.sources.order_by('rank').values_list('passage_ref', flat=True))

            answer = AttemptAnswer.objects.create(attempt=attempt, question=question)
            answer.selected_choices.set(selected)
            AnswerResult.objects.create(
                answer=answer,
                is_correct=is_correct,
                points_awarded=points,
                expected_choice_ids=expected,
                correction_explanation=question.explanation,
                concept_label=question.concept_label,
                difficulty=question.difficulty,
                selected_choice_ids=selected,
                source_refs=source_refs,
            )
            answer_items.append({
                'question_id': str(question.id),
                'concept_id': concept_id_for(question.concept_label),
                'concept_label': question.concept_label,
                'is_correct': is_correct,
                'points_obtained': float(points),
                'points_max': 1.0,
            })
            results.append({
                'question_id': question.id,
                'concept': question.concept_label,
                'is_correct': is_correct,
                'selected_choice_ids': selected,
                'correct_choice_ids': expected,
                'selected_id': str(selected[0]) if selected else None,
                'correct_id': str(expected[0]) if expected else None,
                'explanation': question.explanation,
            })

        attempt.score = score
        attempt.max_score = Decimal(len(questions))
        attempt.status = QuizAttempt.Status.CORRECTED
        attempt.save(update_fields=['score', 'max_score', 'status'])

    max_score = float(attempt.max_score)
    percent = round(100 * float(score) / max_score, 1) if max_score else 0.0
    # Contrat officiel System B -> System C (specification PFA, page 19) + attempt_id
    payload = {
        'user_id': str(owner.pk),
        'activity_id': str(activity.id),
        'activity_type': 'QCM',
        'score': percent,
        'total_questions': len(questions),
        'completed_at': now.astimezone(dt_timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'document_id': activity.course_key,
        'answers': answer_items,
        'attempt_id': str(attempt.id),
    }

    # Notification du System C : ne doit jamais empecher la correction
    try:
        (sink or get_profile_sink()).record_activity(payload)
    except Exception:
        logger.exception('Le System C n\'a pas pu enregistrer la tentative %s', attempt.id)

    profile = (provider or get_profile_provider()).get_profile(owner, activity.course_key)
    return {
        **payload,
        'attempt_number': number,
        'points': float(score),
        'max_points': max_score,
        'duration_seconds': duration_seconds,
        'flagged_question_ids': flagged,
        'results': results,
        'profile_after': asdict(profile),
    }
