"""Acces au profil apprenant (System C) : fournisseur et recepteur, avec valeurs par defaut locales."""
import logging
import os
from importlib import import_module

from django.conf import settings
from django.utils.module_loading import import_string

logger = logging.getLogger(__name__)

DEFAULT_PROVIDER = 'apps.B_GENERATION.quizzes.services.history.LocalHistoryProfileProvider'
DEFAULT_SINK = 'apps.B_GENERATION.generation.services.profile.CLearnerSink'


class NullProfileSink:
    """Recepteur par defaut : B garde deja tout dans AnswerResult, on journalise seulement."""

    def record_activity(self, payload):
        logger.info('Profil: activite %s (%s reponses) prete pour le System C', payload.get('activity_id'), len(payload.get('answers', [])))


class CLearnerSink:
    """Envoie l'activite au System C (C1, LEARN-02) des que son point d'entree existe.

    Convention : apps/C_LEARNER/learner/services/observations.py doit definir
        record_activity(payload: dict) -> None      # payload = contrat officiel B -> C (page 19)
    Tant que cette fonction n'existe pas (ou que l'app C est absente), l'activite est seulement journalisee :
    B garde de toute facon le detail dans ses propres tables (quizzes.AnswerResult).
    Une erreur levee par C est journalisee par la correction et ne bloque jamais l'etudiant.
    """

    MODULE = 'apps.C_LEARNER.learner.services.observations'

    def record_activity(self, payload):
        try:
            module = import_module(self.MODULE)
        except ImportError:
            logger.info('System C absent : activite %s non transmise', payload.get('activity_id'))
            return
        handler = getattr(module, 'record_activity', None)
        if handler is None:
            logger.info('System C : record_activity pas encore implemente (activite %s non transmise)', payload.get('activity_id'))
            return
        handler(payload)


def _path(name, default):
    return getattr(settings, name, None) or os.environ.get(name) or default


def get_profile_provider():
    return import_string(_path('GENERATION_PROFILE_PROVIDER', DEFAULT_PROVIDER))()


def get_profile_sink():
    return import_string(_path('GENERATION_PROFILE_SINK', DEFAULT_SINK))()
