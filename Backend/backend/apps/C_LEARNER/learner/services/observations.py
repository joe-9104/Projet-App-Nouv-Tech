# Propriétaire : C1 (LEARN-02).
# Reçoit les résultats d'un QCM envoyés par le système B, les valide
# et les enregistre. Fournit get_observations(user, concept_code)
# qui retourne une liste de contracts.Observation.
import logging
import uuid
from datetime import datetime, timezone as dt_timezone
from decimal import Decimal, InvalidOperation
from typing import Any, Dict, List, Optional

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.utils import timezone
from django.utils.dateparse import parse_datetime

from apps.B_GENERATION.quizzes.models import AttemptAnswer, Question, QuizAttempt

from ..contracts import Observation
from ..models import Concept, LearningObservation, QuestionConcept
from .concepts import normalize_concept_code

logger = logging.getLogger(__name__)

_REQUIRED_PAYLOAD_FIELDS = ('user_id', 'activity_id', 'attempt_id', 'completed_at', 'answers')
_VALID_CONFIDENCES = frozenset({
    QuestionConcept.MappingConfidence.HIGH,
    QuestionConcept.MappingConfidence.MEDIUM,
    QuestionConcept.MappingConfidence.LOW,
})


class ObservationValidationError(ValueError):
    """Erreur levée lorsqu'un payload d'activité est malformé ou incohérent."""


def _parse_uuid(value: Any, field_name: str) -> uuid.UUID:
    if isinstance(value, uuid.UUID):
        return value
    if not isinstance(value, str) or not value.strip():
        raise ObservationValidationError(f'Champ {field_name!r} invalide ou manquant: {value!r}')
    try:
        return uuid.UUID(value.strip())
    except (ValueError, AttributeError) as exc:
        raise ObservationValidationError(f'Champ {field_name!r} n\'est pas un UUID valide: {value!r}') from exc


def _parse_completed_at(value: Any) -> datetime:
    if isinstance(value, datetime):
        dt = value
    elif isinstance(value, str) and value.strip():
        dt = parse_datetime(value.strip())
        if dt is None:
            raise ObservationValidationError(f'Date completed_at invalide: {value!r}')
    else:
        raise ObservationValidationError(f'Champ completed_at invalide: {value!r}')

    if timezone.is_naive(dt):
        dt = timezone.make_aware(dt, dt_timezone.utc)
    return dt


def _parse_int_id(value: Any) -> Optional[int]:
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, str) and value.strip().lstrip('-').isdigit():
        return int(value.strip())
    return None


def _parse_decimal(value: Any, default: Decimal) -> Optional[Decimal]:
    if value is None:
        return default
    if isinstance(value, bool):
        return None
    try:
        return Decimal(str(value))
    except (InvalidOperation, ValueError, TypeError):
        return None


def _resolve_student(user_id: Any):
    User = get_user_model()
    if isinstance(user_id, bool) or user_id in (None, ''):
        raise ObservationValidationError(f'user_id invalide: {user_id!r}')
    pk = _parse_int_id(user_id)
    lookup_pk = pk if pk is not None else user_id
    try:
        student = User.objects.filter(pk=lookup_pk).first()
    except (ValueError, TypeError) as exc:
        raise ObservationValidationError(f'user_id invalide: {user_id!r}') from exc
    if student is None:
        raise ObservationValidationError(f'Étudiant introuvable pour user_id={user_id!r}')
    return student


def _validate_payload_header(payload: dict) -> tuple:
    if not isinstance(payload, dict):
        raise ObservationValidationError('Le payload doit être un dictionnaire.')

    for field in _REQUIRED_PAYLOAD_FIELDS:
        if field not in payload or payload[field] in (None, ''):
            raise ObservationValidationError(f'Champ obligatoire manquant: {field}')

    answers = payload['answers']
    if not isinstance(answers, list) or not answers:
        raise ObservationValidationError('Le champ "answers" doit être une liste non vide.')

    student = _resolve_student(payload['user_id'])
    activity_uuid = _parse_uuid(payload['activity_id'], 'activity_id')
    attempt_uuid = _parse_uuid(payload['attempt_id'], 'attempt_id')
    completed_at = _parse_completed_at(payload['completed_at'])

    attempt = QuizAttempt.objects.select_related('activity').filter(id=attempt_uuid).first()
    if attempt is None:
        raise ObservationValidationError(f'Tentative introuvable: {attempt_uuid}')
    if attempt.owner_id != student.pk:
        raise ObservationValidationError(
            f'La tentative {attempt_uuid} n\'appartient pas à l\'étudiant {student.pk}.'
        )
    if attempt.activity_id != activity_uuid:
        raise ObservationValidationError(
            f'La tentative {attempt_uuid} ne correspond pas au quiz {activity_uuid}.'
        )

    raw_doc_id = payload.get('document_id')
    document_id = str(raw_doc_id if raw_doc_id is not None else (attempt.activity.course_key or ''))[:255]
    return student, attempt, activity_uuid, completed_at, document_id, answers


def _verify_against_grading_result(
    attempt: QuizAttempt,
    question: Question,
    is_correct: bool,
    points_obtained: Decimal,
    has_explicit_points: bool,
) -> Optional[str]:
    attempt_answer = (
        AttemptAnswer.objects
        .filter(attempt=attempt, question=question)
        .select_related('result')
        .first()
    )
    if attempt_answer is None:
        return None
    try:
        result = attempt_answer.result
    except AttemptAnswer.result.RelatedObjectDoesNotExist:
        return None

    if bool(is_correct) != bool(result.is_correct):
        return 'result_mismatch_with_attempt'
    if has_explicit_points and points_obtained != result.points_awarded:
        return 'points_mismatch_with_attempt'
    return None


def _link_matches_code(link: QuestionConcept, payload_code: str) -> bool:
    """Vérifie si un code/slug du payload correspond au concept lié (code, nom ou alias)."""
    concept = link.concept
    if concept.code.lower() == payload_code:
        return True
    if normalize_concept_code(concept.nom) == payload_code:
        return True
    return any(
        normalize_concept_code(alias) == payload_code
        for alias in (concept.aliases or [])
        if isinstance(alias, str)
    )


def _save_observation(
    *,
    student,
    question: Question,
    concept: Concept,
    activity_id: uuid.UUID,
    attempt_id: uuid.UUID,
    document_id: str,
    is_correct: bool,
    points_obtained: Decimal,
    points_max: Decimal,
    is_valid: bool,
    mapping_confidence: str,
    completed_at: datetime,
) -> bool:
    """Crée une LearningObservation de façon idempotente. Retourne True si créée, False si déjà existante."""
    try:
        with transaction.atomic():
            _, created = LearningObservation.objects.get_or_create(
                student=student,
                activity_id=activity_id,
                attempt_id=attempt_id,
                question=question,
                concept=concept,
                defaults={
                    'document_id': document_id,
                    'is_correct': is_correct,
                    'points_obtained': points_obtained,
                    'points_max': points_max,
                    'is_valid': is_valid,
                    'mapping_confidence': mapping_confidence,
                    'completed_at': completed_at,
                },
            )
            return created
    except IntegrityError:
        return False


def record_activity(payload: dict) -> Dict[str, Any]:
    """Valide un payload d'activité QCM du système B et enregistre les observations d'apprentissage."""
    student, attempt, activity_uuid, completed_at, document_id, answers = _validate_payload_header(payload)

    recorded = 0
    skipped = 0
    invalid_count = 0
    rejected: List[Dict[str, Any]] = []

    with transaction.atomic():
        for item in answers:
            if not isinstance(item, dict):
                logger.warning('Réponse malformée ignorée dans attempt %s: %r', attempt.id, item)
                rejected.append({'question_id': None, 'reason': 'malformed_answer'})
                continue

            raw_qid = item.get('question_id')
            qid = _parse_int_id(raw_qid)
            if qid is None:
                logger.warning('question_id invalide (%r) dans attempt %s', raw_qid, attempt.id)
                rejected.append({'question_id': raw_qid, 'reason': 'invalid_question_id'})
                continue

            question = Question.objects.filter(pk=qid).first()
            if question is None:
                logger.warning('Question introuvable (id=%s) dans attempt %s', qid, attempt.id)
                rejected.append({'question_id': qid, 'reason': 'question_not_found'})
                continue

            if question.activity_id != attempt.activity_id:
                logger.warning(
                    'Question %s n\'appartient pas au quiz %s (attempt %s)',
                    qid, attempt.activity_id, attempt.id,
                )
                rejected.append({'question_id': qid, 'reason': 'question_not_in_activity'})
                continue

            raw_is_correct = item.get('is_correct')
            if not isinstance(raw_is_correct, bool):
                logger.warning('Champ is_correct invalide pour question %s: %r', qid, raw_is_correct)
                rejected.append({'question_id': qid, 'reason': 'invalid_is_correct'})
                continue

            has_explicit_points = 'points_obtained' in item and item['points_obtained'] is not None
            points_obtained = _parse_decimal(
                item.get('points_obtained'),
                Decimal('1') if raw_is_correct else Decimal('0'),
            )
            points_max = _parse_decimal(item.get('points_max'), Decimal('1'))
            if points_obtained is None or points_max is None or points_max <= 0:
                logger.warning('Points invalides pour question %s dans attempt %s', qid, attempt.id)
                rejected.append({'question_id': qid, 'reason': 'invalid_points'})
                continue

            mismatch_reason = _verify_against_grading_result(
                attempt=attempt,
                question=question,
                is_correct=raw_is_correct,
                points_obtained=points_obtained,
                has_explicit_points=has_explicit_points,
            )
            if mismatch_reason is not None:
                logger.warning(
                    'Incohérence avec la correction B pour question %s (attempt %s): %s',
                    qid, attempt.id, mismatch_reason,
                )
                rejected.append({'question_id': qid, 'reason': mismatch_reason})
                continue

            links = list(
                QuestionConcept.objects
                .filter(question=question)
                .select_related('concept')
                .order_by('concept__code')
            )
            if not links:
                logger.warning('Aucune association QuestionConcept pour question %s', qid)
                rejected.append({'question_id': qid, 'reason': 'missing_question_concept_link'})
                continue

            raw_code = item.get('concept_code')
            if raw_code is None:
                raw_code = item.get('concept_id')
            payload_code = normalize_concept_code(raw_code) if raw_code else ''

            if payload_code:
                if not any(_link_matches_code(link, payload_code) for link in links):
                    logger.warning(
                        'Concept %r absent du catalogue ou non associé à la question %s',
                        payload_code, qid,
                    )
                    rejected.append({
                        'question_id': qid,
                        'concept_code': payload_code,
                        'reason': 'unlinked_or_unknown_concept',
                    })
                    continue

            for link in links:
                confidence = link.mapping_confidence
                if confidence not in _VALID_CONFIDENCES:
                    logger.warning(
                        'Niveau de confiance invalide (%r) sur QuestionConcept %s',
                        confidence, link.pk,
                    )
                    rejected.append({
                        'question_id': qid,
                        'concept_code': link.concept.code,
                        'reason': 'invalid_mapping_confidence',
                    })
                    continue

                is_valid = confidence != QuestionConcept.MappingConfidence.LOW
                if not is_valid:
                    invalid_count += 1
                logger.info(
                    '[C][OBSERVATION][VALIDATION] attempt_id=%s question_id=%s concept_code=%s is_correct=%s mapping_confidence=%s is_valid=%s reason=%s',
                    attempt.id, qid, link.concept.code, raw_is_correct, confidence, is_valid,
                    None if is_valid else 'low_mapping_confidence',
                )
                created = _save_observation(
                    student=student,
                    question=question,
                    concept=link.concept,
                    activity_id=activity_uuid,
                    attempt_id=attempt.id,
                    document_id=document_id,
                    is_correct=raw_is_correct,
                    points_obtained=points_obtained,
                    points_max=points_max,
                    is_valid=is_valid,
                    mapping_confidence=confidence,
                    completed_at=completed_at,
                )
                if created:
                    recorded += 1
                else:
                    skipped += 1

    logger.info(
        '[C][OBSERVATIONS][SUMMARY] attempt_id=%s activity_id=%s document_id=%s recorded=%d skipped=%d invalid=%d rejected=%d',
        attempt.id, activity_uuid, document_id, recorded, skipped, invalid_count, len(rejected),
    )
    return {
        'recorded': recorded,
        'skipped': skipped,
        'rejected': rejected,
    }


def get_observations(user, concept_code: str) -> List[Observation]:
    """Retourne l'historique chronologique des observations valides et fiables pour C2."""
    if user is None or not getattr(user, 'pk', None) or not concept_code:
        return []

    normalized_code = concept_code.strip().lower()
    queryset = (
        LearningObservation.objects
        .filter(
            student=user,
            concept__code=normalized_code,
            is_valid=True,
        )
        .exclude(mapping_confidence=QuestionConcept.MappingConfidence.LOW)
        .select_related('concept')
        .order_by('completed_at', 'id')
    )

    return [
        Observation(
            concept_code=obs.concept.code,
            is_correct=obs.is_correct,
            is_valid=obs.is_valid,
            mapping_confidence=obs.mapping_confidence,
        )
        for obs in queryset
    ]
