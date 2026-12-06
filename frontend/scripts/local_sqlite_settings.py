"""Local-only SQLite settings override so the real Django backend can run
locally for frontend auth & document development even when PostgreSQL is not
installed on the host machine. Leaves Backend/ completely unmodified.
"""
from pathlib import Path
from backend_django_server.settings import *  # noqa: F401, F403

_DATA_DIR = Path(__file__).resolve().parent.parent / ".local-dev"
_DATA_DIR.mkdir(parents=True, exist_ok=True)

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": str(_DATA_DIR / "athenia_dev.sqlite3"),
    }
}
