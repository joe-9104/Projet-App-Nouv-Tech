# Propriétaire : C2 (LEARN-03).
# estimate_mastery(observations) -> contracts.MasteryEstimate
# Fonction pure, sans accès à la base de données.
# Règle : sans observation valide, mastery = None et confidence = "none".

"""LEARN-03 : estimation de la maîtrise et de la confiance (C2).

Fonctions pures : aucun accès à la base de données. Elles travaillent sur des
contracts.Observation fournies par C1 (services/observations.py).

Règles (déterministes, à valider par l'équipe) :
- Une observation est exploitable si la question est valide ET si
  l'association au concept est fiable ("high").
- maîtrise = bonnes réponses / observations exploitables.
- Sans observation exploitable : maîtrise = None (inconnue, jamais 0) et
  confiance = "none".
- Confiance indépendante de la maîtrise, selon le nombre d'observations :
  1-2 -> "low", 3-5 -> "medium", plus de 5 -> "high".
"""
from collections import defaultdict
from typing import Iterable, List

from ..contracts import MasteryEstimate, Observation

REQUIRED_MAPPING_CONFIDENCE = "high"
LOW_MAX_OBSERVATIONS = 2
MEDIUM_MAX_OBSERVATIONS = 5


def is_usable(observation: Observation) -> bool:
    """Une observation compte seulement si la question et l'association sont fiables."""
    return (
        observation.is_valid
        and observation.mapping_confidence == REQUIRED_MAPPING_CONFIDENCE
    )


def confidence_level(observation_count: int) -> str:
    """Niveau de confiance, selon le volume d'observations exploitables."""
    if observation_count <= 0:
        return "none"
    if observation_count <= LOW_MAX_OBSERVATIONS:
        return "low"
    if observation_count <= MEDIUM_MAX_OBSERVATIONS:
        return "medium"
    return "high"


def estimate_mastery(
    concept_code: str, observations: Iterable[Observation]
) -> MasteryEstimate:
    """Estime la maîtrise d'UN concept. Les observations d'autres concepts sont ignorées."""
    usable = [
        o for o in observations
        if o.concept_code == concept_code and is_usable(o)
    ]
    total = len(usable)
    if total == 0:
        return MasteryEstimate(
            concept_code=concept_code,
            mastery=None,
            confidence="none",
            observations=0,
        )
    correct = sum(1 for o in usable if o.is_correct)
    return MasteryEstimate(
        concept_code=concept_code,
        mastery=correct / total,
        confidence=confidence_level(total),
        observations=total,
    )


def estimate_all(observations: Iterable[Observation]) -> List[MasteryEstimate]:
    """Estime la maîtrise de chaque concept présent dans les observations (ordre alphabétique)."""
    by_concept = defaultdict(list)
    for o in observations:
        by_concept[o.concept_code].append(o)
    return [
        estimate_mastery(code, by_concept[code])
        for code in sorted(by_concept)
    ]
