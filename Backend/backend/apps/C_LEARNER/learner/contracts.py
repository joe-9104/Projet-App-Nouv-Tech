"""Contrat d'échange entre C1 (données) et C2 (calculs).

Ne modifier qu'après accord des deux développeurs.
Pas de dépendance à Django ni à l'ORM : ces classes sont de simples données.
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