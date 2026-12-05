"""Settings de dev du System B avec SQLite : pas de PostgreSQL, pas de mot de passe.

Nouveau fichier. Usage :
    python manage.py migrate --settings=backend_django_server.settings_b_sqlite
"""
import os

# settings.py lit ces variables dans .env ; valeurs factices si .env est absent
os.environ.setdefault('DB_NAME', 'unused')
os.environ.setdefault('DB_USER', 'unused')
os.environ.setdefault('DB_PASSWORD', 'unused')

from .settings_b_dev import *  # noqa: F401,F403,E402
from .settings_b_dev import BASE_DIR  # noqa: E402

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': BASE_DIR / 'db_b_dev.sqlite3',
    }
}
