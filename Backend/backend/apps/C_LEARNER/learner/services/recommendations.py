# Propriétaire : C2 (LEARN-03).
# estimate_mastery(observations) -> contracts.MasteryEstimate
# Fonction pure, sans accès à la base de données.
# Règle : sans observation valide, mastery = None et confidence = "none".

"""REC-01 / REC-02 : recommandations explicables et démarrage à froid (C2).

Moteur de règles simple, prévisible et testable (pas de LLM). Ordre d'évaluation :
1. maîtrise inconnue            -> "diagnostic"
2. confiance faible             -> "collect_more_observations"
3. maîtrise < REVISION_BELOW    -> "revision"
4. maîtrise < PRACTICE_BELOW    -> "practice"
5. sinon                        -> "advance"
Les seuils sont des choix de conception, à ajuster par l'équipe.
Une recommandation est une aide à la décision, pas un ordre.
"""
from dataclasses import asdict, dataclass
from typing import Iterable, List, Optional

from ..contracts import MasteryEstimate

DIAGNOSTIC = "diagnostic"
COLLECT_MORE = "collect_more_observations"
REVISION = "revision"
PRACTICE = "practice"
ADVANCE = "advance"

REVISION_BELOW = 0.50
PRACTICE_BELOW = 0.75

# Ordre d'affichage : les concepts les plus fragiles d'abord.
_PRIORITY = {REVISION: 0, PRACTICE: 1, COLLECT_MORE: 2, DIAGNOSTIC: 3, ADVANCE: 4}


@dataclass
class Recommendation:
    concept_code: Optional[str]  # None = recommandation globale (démarrage à froid)
    action: str
    reason: str
    mastery: Optional[float]
    confidence: str

    def to_dict(self) -> dict:
        return asdict(self)


def _percent(mastery: float) -> int:
    return int(round(mastery * 100))


def recommend_for_concept(estimate: MasteryEstimate) -> Recommendation:
    """Recommandation pour un concept, avec sa justification."""
    code = estimate.concept_code
    mastery = estimate.mastery
    if mastery is None:
        return Recommendation(
            code, DIAGNOSTIC,
            "Aucune observation exploitable : la maîtrise est inconnue, "
            "une évaluation diagnostique est proposée.",
            None, estimate.confidence,
        )
    if estimate.confidence == "low":
        return Recommendation(
            code, COLLECT_MORE,
            f"Seulement {estimate.observations} observation(s) exploitable(s) : "
            "l'estimation n'est pas assez fiable, il faut davantage de questions.",
            mastery, estimate.confidence,
        )
    if mastery < REVISION_BELOW:
        return Recommendation(
            code, REVISION,
            f"La maîtrise estimée est de {_percent(mastery)} % : "
            "réviser et pratiquer ce concept.",
            mastery, estimate.confidence,
        )
    if mastery < PRACTICE_BELOW:
        return Recommendation(
            code, PRACTICE,
            f"La maîtrise estimée est de {_percent(mastery)} % : "
            "des exercices supplémentaires sont conseillés.",
            mastery, estimate.confidence,
        )
    return Recommendation(
        code, ADVANCE,
        f"La maîtrise estimée est de {_percent(mastery)} % : "
        "vous pouvez passer au concept suivant.",
        mastery, estimate.confidence,
    )


def recommend(
    estimates: Iterable[MasteryEstimate],
    catalog_codes: Optional[Iterable[str]] = None,
    focus_concepts: Optional[Iterable[str]] = None,
) -> List[Recommendation]:
    """Recommandations triées, de la plus urgente à la moins urgente.

    - catalog_codes : concepts connus du catalogue (C1). Ceux sans estimation
      reçoivent un diagnostic : on ne prétend pas les connaître.
    - focus_concepts : demande explicite de l'étudiant. Seuls ces concepts sont
      traités (un concept demandé sans donnée reçoit un diagnostic).
    - Aucun concept du tout : démarrage à froid, un diagnostic global.
    """
    by_code = {e.concept_code: e for e in estimates}

    if catalog_codes is not None:
        for code in catalog_codes:
            by_code.setdefault(code, MasteryEstimate(code, None, "none", 0))

    if focus_concepts is not None:
        focus = list(focus_concepts)
        by_code = {
            code: by_code.get(code, MasteryEstimate(code, None, "none", 0))
            for code in focus
        }

    if not by_code:
        return [Recommendation(
            None, DIAGNOSTIC,
            "Aucune donnée sur votre progression : un QCM diagnostique "
            "équilibré est proposé pour commencer.",
            None, "none",
        )]

    recommendations = [recommend_for_concept(e) for e in by_code.values()]
    recommendations.sort(key=lambda r: (
        _PRIORITY[r.action],
        r.mastery if r.mastery is not None else 1.0,
        r.concept_code or "",
    ))
    return recommendations