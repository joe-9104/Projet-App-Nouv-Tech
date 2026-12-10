"""Fournisseur de profil pour le système B (propriétaire : C2).

B appelle get_profile(owner, course_key) avant de générer un QCM. Pour le
brancher, définir dans settings.py ou apps/B_GENERATION/.env.b :

    GENERATION_PROFILE_PROVIDER=apps.C_LEARNER.learner.services.profile_provider.CProfileProvider

Règles (voir INTEGRATION_SYSTEM_C.md) :
- is_first_time = True s'il n'y a aucune observation exploitable sur ce cours ;
- un concept sans maîtrise connue est ABSENT de weak_concepts (inconnu != faible) ;
- known_concepts : les noms des concepts déjà rencontrés sur ce cours.
"""
from collections import OrderedDict
import logging
from typing import List

from apps.B_GENERATION.generation.learner_contracts import (
    ConceptStat,
    LearnerProfile,
    MistakeRecord,
)

from ..contracts import Observation
from ..models import LearningObservation
from .mastery import estimate_all, is_usable
from .recommendations import PRACTICE_BELOW, REVISION_BELOW

MAX_MISTAKES = 5
logger = logging.getLogger(__name__)


def _level(mastery):
    if mastery is None:
        return None
    if mastery < REVISION_BELOW:
        return "beginner"
    if mastery < PRACTICE_BELOW:
        return "intermediate"
    return "advanced"


class CProfileProvider:
    def get_profile(self, owner, course_key) -> LearnerProfile:
        student_id = getattr(owner, "pk", None)
        logger.info("[C->B][PROFILE][START] student_id=%s course_key=%s", student_id, course_key)
        if owner is None or not student_id:
            logger.info("[C->B][PROFILE][SUCCESS] student_id=%s course_key=%s is_first_time=True usable_observations=0 (anonymous)", student_id, course_key)
            return LearnerProfile(course_key=course_key)

        rows = list(
            LearningObservation.objects
            .filter(student=owner, document_id=course_key)
            .select_related("concept", "question")
            .order_by("completed_at", "id")
        )
        observations = [
            Observation(r.concept.code, r.is_correct, r.is_valid, r.mapping_confidence)
            for r in rows
        ]
        usable_rows = [r for r, o in zip(rows, observations) if is_usable(o)]
        if not usable_rows:
            logger.info(
                "[C->B][PROFILE][SUCCESS] student_id=%s course_key=%s is_first_time=True overall_level=None overall_mastery=None known_concepts=0 weak_concepts=0 recent_mistakes=0 usable_observations=0",
                student_id, course_key,
            )
            return LearnerProfile(course_key=course_key, is_first_time=True)

        names = {r.concept.code: r.concept.nom for r in usable_rows}
        stats = {}
        for r in usable_rows:
            s = stats.setdefault(r.concept.code, {"attempts": 0, "correct": 0, "last": None})
            s["attempts"] += 1
            s["correct"] += 1 if r.is_correct else 0
            s["last"] = r.completed_at  # lignes triées : la dernière est la plus récente

        estimates = [e for e in estimate_all(observations) if e.mastery is not None]
        weak = [
            ConceptStat(
                concept=names[e.concept_code],
                attempts=stats[e.concept_code]["attempts"],
                correct=stats[e.concept_code]["correct"],
                mastery=e.mastery,
                last_seen=stats[e.concept_code]["last"].isoformat(),
            )
            for e in estimates
            if e.mastery < PRACTICE_BELOW
        ]
        weak.sort(key=lambda c: c.mastery)

        overall = (
            sum(e.mastery for e in estimates) / len(estimates) if estimates else None
        )
        known_list = sorted(set(names.values()))
        mistakes_list = self._recent_mistakes(usable_rows, names)
        level = _level(overall)
        logger.info(
            "[C->B][PROFILE][SUCCESS] student_id=%s course_key=%s is_first_time=False overall_level=%s overall_mastery=%s known_concepts=%d weak_concepts=%d recent_mistakes=%d usable_observations=%d",
            student_id, course_key, level, round(overall, 4) if overall is not None else None,
            len(known_list), len(weak), len(mistakes_list), len(usable_rows),
        )
        return LearnerProfile(
            course_key=course_key,
            is_first_time=False,
            overall_level=level,
            overall_mastery=overall,
            known_concepts=known_list,
            weak_concepts=weak,
            recent_mistakes=mistakes_list,
        )

    @staticmethod
    def _recent_mistakes(usable_rows, names) -> List[MistakeRecord]:
        wrong = OrderedDict()
        for r in reversed(usable_rows):  # du plus récent au plus ancien
            if r.is_correct:
                continue
            key = (r.question_id, r.concept.code)
            if key in wrong:
                wrong[key]["times"] += 1
            else:
                wrong[key] = {"concept": names[r.concept.code], "text": r.question.text, "times": 1}
        return [
            MistakeRecord(concept=v["concept"], question_text=v["text"], times_wrong=v["times"])
            for v in list(wrong.values())[:MAX_MISTAKES]
        ]