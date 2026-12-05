"""Acces au profil apprenant (System C) : fournisseur et recepteur, avec valeurs par defaut locales."""
import logging
import os

from django.conf import settings
from django.utils.module_loading import import_string

logger = logging.getLogger(__name__)

DEFAULT_PROVIDER = 'apps.B_GENERATION.quizzes.services.history.LocalHistoryProfileProvider'
DEFAULT_SINK = 'apps.B_GENERATION.generation.services.profile.NullProfileSink'


class NullProfileSink:
    """Recepteur par defaut : B garde deja tout dans AnswerResult, on journalise seulement."""

    def record_activity(self, payload):
        logger.info('Profil: activite %s (%s reponses) prete pour le System C', payload.get('activity_id'), len(payload.get('answers', [])))


def _path(name, default):
    return getattr(settings, name, None) or os.environ.get(name) or default


def get_profile_provider():
    return import_string(_path('GENERATION_PROFILE_PROVIDER', DEFAULT_PROVIDER))()


def get_profile_sink():
    return import_string(_path('GENERATION_PROFILE_SINK', DEFAULT_SINK))()
