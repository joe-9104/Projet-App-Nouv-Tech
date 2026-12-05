"""Profil apprenant calcule localement a partir de l'historique de B (AnswerResult).

C'est le fournisseur par defaut tant que le System C n'est pas branche.
Le System C peut le remplacer par le sien (meme methode get_profile) via GENERATION_PROFILE_PROVIDER.
"""
from apps.B_GENERATION.generation.learner_contracts import (
    ConceptStat,
    LearnerProfile,
    MistakeRecord,
)

from ..models import AnswerResult

WEAK_THRESHOLD = 0.6  # maitrise sous laquelle une notion est consideree faible
MAX_WEAK = 5
MAX_MISTAKES = 5


def _smoothed(correct, total):
    """Maitrise lissee (loi de Laplace) : evite 0% ou 100% apres une seule reponse."""
    return round((correct + 1) / (total + 2), 3)


def _level(mastery):
    if mastery < 0.45:
        return 'beginner'
    if mastery < 0.75:
        return 'intermediate'
    return 'advanced'


class LocalHistoryProfileProvider:
    def get_profile(self, owner, course_key):
        rows = list(
            AnswerResult.objects.filter(
                answer__attempt__owner=owner,
                answer__attempt__activity__course_key=course_key,
            )
            .select_related('answer__question')
            .order_by('created_at', 'id')
        )
        if not rows:
            return LearnerProfile(course_key=course_key, is_first_time=True)

        stats = {}
        for r in rows:
            label = (r.concept_label or '').strip()
            if not label:
                continue
            s = stats.setdefault(label.lower(), {'label': label, 'attempts': 0, 'correct': 0, 'last': None})
            s['label'] = label  # garde l'etiquette la plus recente
            s['attempts'] += 1
            s['correct'] += 1 if r.is_correct else 0
            s['last'] = r.created_at

        concepts = [
            ConceptStat(
                concept=s['label'],
                attempts=s['attempts'],
                correct=s['correct'],
                mastery=_smoothed(s['correct'], s['attempts']),
                last_seen=s['last'].isoformat() if s['last'] else None,
            )
            for s in stats.values()
        ]
        weak = sorted((c for c in concepts if c.mastery < WEAK_THRESHOLD), key=lambda c: (c.mastery, -c.attempts))[:MAX_WEAK]

        total = len(rows)
        overall = _smoothed(sum(1 for r in rows if r.is_correct), total)

        wrong_by_question = {}
        for r in rows:  # du plus ancien au plus recent
            if not r.is_correct:
                entry = wrong_by_question.setdefault(r.answer.question_id, {'times': 0, 'row': r})
                entry['times'] += 1
                entry['row'] = r
        recent = sorted(wrong_by_question.values(), key=lambda e: e['row'].created_at, reverse=True)[:MAX_MISTAKES]
        mistakes = [
            MistakeRecord(
                concept=(e['row'].concept_label or '').strip(),
                question_text=e['row'].answer.question.text,
                times_wrong=e['times'],
            )
            for e in recent
        ]

        return LearnerProfile(
            course_key=course_key,
            is_first_time=False,
            overall_level=_level(overall),
            overall_mastery=overall,
            known_concepts=sorted({c.concept for c in concepts}),
            weak_concepts=weak,
            recent_mistakes=mistakes,
        )
