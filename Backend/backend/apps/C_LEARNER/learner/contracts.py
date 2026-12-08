"""Contrat d'échange entre C1 (données) et C2 (calculs).

Ne modifier qu'après accord des deux développeurs.
Pas de dépendance à Django ni à l'ORM : ces classes sont de simples données.

Règles de validation et de prise en compte des observations :
- Chaque observation a une confiance de rattachement : high, medium ou low.
- C1 détermine la validité (is_valid) selon la fiabilité et la qualité de l'association.
- C2 prend en compte toute observation valide et ajuste son influence :
  high = poids 1.0, medium = poids 0.5, low = poids 0 (exclue du calcul).
  Poids initiaux, à valider par l'équipe.
- Règle de cohérence : une observation déclarée valide par C1 n'est jamais
  ignorée silencieusement par C2 (sauf confiance low).
"""
from dataclasses import dataclass
from typing import Optional


@dataclass
class Observation:
    concept_code: str
    is_correct: bool
    is_valid: bool
    mapping_confidence: str  # "high" | "medium" | "low"


@dataclass
class MasteryEstimate:
    concept_code: str
    mastery: Optional[float]  # None = inconnu (jamais 0 par défaut)
    confidence: str           # "none" | "low" | "medium" | "high"
    observations: int