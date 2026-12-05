"""Contrat d'echange entre le System B (generation/QCM) et le System C (profil apprenant).

Deux sens :

  C -> B : un fournisseur de profil (LearnerProfileProvider)
           get_profile(owner, course_key) -> LearnerProfile
           B s'en sert pour savoir si c'est la 1re fois sur ce cours et quelles sont les faiblesses.

  B -> C : un recepteur d'activites (ProfileSink)
           record_activity(payload: dict)
           B l'appelle apres chaque correction avec le contrat officiel "System B -> System C"
           (specification PFA, page 19) : user_id, activity_id, activity_type="QCM", score (0-100),
           total_questions, completed_at (ISO 8601 UTC), document_id, answers[{question_id, concept_id,
           is_correct, points_obtained, points_max}]. Champs additionnels : attempt_id (racine) et
           concept_label (par reponse), que C peut ignorer.

Tant que C n'est pas termine, B utilise des versions locales par defaut
(historique calcule a partir de ses propres tables, et un recepteur qui ne fait que journaliser).
Pour brancher le vrai System C, definir dans settings.py ou dans .env.b :

    GENERATION_PROFILE_PROVIDER = "chemin.vers.MonProvider"
    GENERATION_PROFILE_SINK     = "chemin.vers.MonSink"
"""
from dataclasses import dataclass, field
from typing import List, Optional
import re
import unicodedata


def course_key_for(scope) -> str:
    """Identifiant stable d'un cours : les ids de documents du perimetre, tries, ou 'default'."""
    ids = (scope or {}).get('document_ids') or []
    keys = sorted({str(i) for i in ids})
    return ','.join(keys) or 'default'


@dataclass(frozen=True)
class ConceptStat:
    concept: str
    attempts: int
    correct: int
    mastery: float  # 0 a 1, lissee pour eviter les extremes avec peu de reponses
    last_seen: Optional[str] = None  # date ISO


@dataclass(frozen=True)
class MistakeRecord:
    concept: str
    question_text: str
    times_wrong: int = 1


@dataclass(frozen=True)
class LearnerProfile:
    course_key: str
    is_first_time: bool = True  # True : aucune reponse connue sur ce cours (cold start)
    overall_level: Optional[str] = None  # beginner | intermediate | advanced
    overall_mastery: Optional[float] = None
    known_concepts: List[str] = field(default_factory=list)
    weak_concepts: List[ConceptStat] = field(default_factory=list)
    recent_mistakes: List[MistakeRecord] = field(default_factory=list)


def concept_id_for(label) -> str:
    """Identifiant stable d'un concept a partir de son etiquette (ex. 'Parcours en largeur' -> 'parcours-en-largeur')."""
    text = unicodedata.normalize('NFKD', (label or '').strip().lower())
    text = ''.join(c for c in text if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]+', '-', text).strip('-') or 'concept'
