"""Lien entre les données de C1 et les calculs de C2 (propriétaire : C2).

C1 fournit get_observations(user, concept_code), qui travaille concept par
concept. Ce module liste les concepts sur lesquels l'étudiant a déjà été
observé, puis rassemble leurs observations. Les calculs (mastery.py,
recommendations.py) restent indépendants de la base de données.
"""
from typing import List

from ..contracts import Observation
from ..models import LearningObservation
from .observations import get_observations


def observed_concept_codes(user) -> List[str]:
    """Codes des concepts pour lesquels l'étudiant a au moins une observation."""
    if user is None or not getattr(user, 'pk', None):
        return []
    # set() : le tri par défaut du modèle (Meta.ordering) rend distinct() inefficace.
    return sorted(set(
        LearningObservation.objects
        .filter(student=user)
        .values_list('concept__code', flat=True)
    ))


def load_observations(user) -> List[Observation]:
    """Toutes les observations exploitables de l'étudiant, tous concepts confondus."""
    observations: List[Observation] = []
    for code in observed_concept_codes(user):
        observations.extend(get_observations(user, code))
    return observations