"""Acces au profil apprenant (System C) : fournisseur et recepteur, avec valeurs par defaut locales."""
import logging
import os
from importlib import import_module
from dotenv import load_dotenv

from django.conf import settings
from django.utils.module_loading import import_string
load_dotenv(
    os.path.join(
        os.path.dirname(__file__),
        '..',
        '..',
        '.env.b'
    )
)
logger = logging.getLogger(__name__)

DEFAULT_PROVIDER = 'apps.B_GENERATION.quizzes.services.history.LocalHistoryProfileProvider'
DEFAULT_SINK = 'apps.B_GENERATION.generation.services.profile.CLearnerSink'


class NullProfileSink:
    """Recepteur par defaut : B garde deja tout dans AnswerResult, on journalise seulement."""

    def record_activity(self, payload):
        logger.info('Profil: activite %s (%s reponses) prete pour le System C', payload.get('activity_id'), len(payload.get('answers', [])))

    def map_question_concepts(self, question):
        logger.info('Profil: question %s prete pour l\'association de concepts (System C)', getattr(question, 'pk', None))


class CLearnerSink:
    """Envoie l'activite et le mapping de concepts au System C des que ses points d'entree existent.

    Convention :
    - apps/C_LEARNER/learner/services/observations.py : record_activity(payload: dict) -> None
    - apps/C_LEARNER/learner/services/concepts.py     : associate_question_concepts(question)
    """

    MODULE = 'apps.C_LEARNER.learner.services.observations'
    CONCEPTS_MODULE = 'apps.C_LEARNER.learner.services.concepts'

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

    def map_question_concepts(self, question):
        try:
            module = import_module(self.CONCEPTS_MODULE)
        except ImportError:
            logger.info('System C absent : concepts de la question %s non associes', getattr(question, 'pk', None))
            return
        handler = getattr(module, 'associate_question_concepts', None)
        if handler is None:
            logger.info('System C : associate_question_concepts pas encore implemente')
            return
        return handler(question)


def _path(name, default):
    return getattr(settings, name, None) or os.environ.get(name) or default


def get_profile_provider():
    return import_string(_path('GENERATION_PROFILE_PROVIDER', DEFAULT_PROVIDER))()


def get_profile_sink():
    return import_string(_path('GENERATION_PROFILE_SINK', DEFAULT_SINK))()
