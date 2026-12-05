"""Settings de developpement du System B (nouveau fichier : n'en modifie aucun autre).

Reprend settings.py et ajoute les apps du System B. Fonctionne dans les deux cas :
  - settings.py du projet encore casse (pointe vers 'apps.documents', qui n'existe pas) :
    l'app 'documents' du System A est declaree ici avec son vrai chemin ;
  - settings.py corrige par l'equipe : il est repris tel quel, B s'ajoute simplement.

Usage :
    python manage.py runserver --settings=backend_django_server.settings_b_dev
"""
from django.apps import AppConfig

from .settings import *  # noqa: F401,F403
from .settings import INSTALLED_APPS as _BASE_APPS


class DocumentsDevConfig(AppConfig):
    """Declare l'app 'documents' (System A) avec son vrai chemin, sans editer son apps.py."""

    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.A_RAG.documents'
    label = 'documents'


_B_APPS = [
    'apps.B_GENERATION.generation.apps.GenerationConfig',
    'apps.B_GENERATION.quizzes.apps.QuizzesConfig',
]

if any(app.startswith('apps.documents') for app in _BASE_APPS):
    # Ancien chemin casse : on le remplace par une declaration qui fonctionne
    INSTALLED_APPS = [
        app for app in _BASE_APPS
        if not app.startswith(('apps.documents', 'apps.A_RAG.documents'))
    ] + ['backend_django_server.settings_b_dev.DocumentsDevConfig'] + _B_APPS
else:
    INSTALLED_APPS = list(_BASE_APPS) + [app for app in _B_APPS if app not in _BASE_APPS]

# URLs : celles du projet si elles fonctionnent, plus celles du System B
ROOT_URLCONF = 'backend_django_server.urls_b_dev'
