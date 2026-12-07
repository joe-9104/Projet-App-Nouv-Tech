# Propriétaire : C2 (LEARN-03).
# estimate_mastery(observations) -> contracts.MasteryEstimate
# Fonction pure, sans accès à la base de données.
# Règle : sans observation valide, mastery = None et confidence = "none".

"""LEARN-03 : estimation de la maîtrise et de la confiance (C2).

Fonctions pures : aucun accès à la base de données. Elles travaillent sur des
contracts.Observation fournies par C1 (services/observations.py).

Règles (déterministes, poids initiaux à valider par l'équipe) :
- C1 décide de la validité (is_valid). C2 prend en compte TOUTE observation
  valide et ajuste son influence selon la confiance du rattachement au concept :
  high = poids 1.0, medium = poids 0.5, low (ou inconnue) = poids 0 (exclue).
- maîtrise = somme des poids des bonnes réponses / somme des poids.
- Sans observation exploitable : maîtrise = None (inconnue, jamais 0) et
  confiance = "none".
- Confiance indépendante de la maîtrise, selon le poids cumulé des observations :
  jusqu'à 2 -> "low", jusqu'à 5 -> "medium", plus de 5 -> "high".
  (Deux observations medium pèsent donc autant qu'une observation high.)
"""
from collections import defaultdict
from typing import Iterable, List

from ..contracts import MasteryEstimate, Observation

# Poids selon la confiance du rattachement question -> concept.
CONFIDENCE_WEIGHTS = {"high": 1.0, "medium": 0.5, "low": 0.0}
LOW_MAX_WEIGHT = 2
MEDIUM_MAX_WEIGHT = 5


def observation_weight(observation: Observation) -> float:
    """Poids d'une observation : 0 si invalide ou de confiance inconnue/faible."""
    if not observation.is_valid:
        return 0.0
    return CONFIDENCE_WEIGHTS.get(observation.mapping_confidence, 0.0)


def is_usable(observation: Observation) -> bool:
    """Une observation compte si elle est valide et de poids non nul."""
    return observation_weight(observation) > 0


def confidence_level(total_weight: float) -> str:
    """Niveau de confiance, selon le poids cumulé des observations exploitables."""
    if total_weight <= 0:
        return "none"
    if total_weight <= LOW_MAX_WEIGHT:
        return "low"
    if total_weight <= MEDIUM_MAX_WEIGHT:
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
    if not usable:
        return MasteryEstimate(
            concept_code=concept_code,
            mastery=None,
            confidence="none",
            observations=0,
        )
    total_weight = sum(observation_weight(o) for o in usable)
    correct_weight = sum(observation_weight(o) for o in usable if o.is_correct)
    return MasteryEstimate(
        concept_code=concept_code,
        mastery=correct_weight / total_weight,
        confidence=confidence_level(total_weight),
        observations=len(usable),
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