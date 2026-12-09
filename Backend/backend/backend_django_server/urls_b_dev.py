"""URLs de developpement du System B (nouveau fichier).

Si les urls du projet (urls.py) fonctionnent, elles sont reprises, y compris celles du System A.
Sinon (ex. vue manquante cote System A), seul l'admin est conserve. Les routes du System B s'ajoutent toujours.
"""
import logging

from django.contrib import admin
from django.urls import include, path

logger = logging.getLogger(__name__)

try:
    from .urls import urlpatterns as _project_patterns
except Exception as exc:  # urls du projet encore cassees : on continue sans elles
    logger.warning('urls.py du projet inutilisables (%s) : seul l\'admin est charge', exc)
    _project_patterns = None

_b_routes = [
    path('api-auth/', include('rest_framework.urls')),
    path('api/generation/', include('apps.B_GENERATION.generation.urls')),
    path('api/quizzes/', include('apps.B_GENERATION.quizzes.urls')),
]

if _project_patterns is None:
    urlpatterns = [path('admin/', admin.site.urls)] + _b_routes
else:
    urlpatterns = list(_project_patterns) + _b_routes
path('api/generation/', include('apps.B_GENERATION.generation.urls')),
path('api/quizzes/', include('apps.B_GENERATION.quizzes.urls')),
