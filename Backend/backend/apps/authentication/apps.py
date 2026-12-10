import sys

from django.apps import AppConfig
from django.db.models.signals import post_migrate


def _ensure_admin_after_migrate(sender, **kwargs):
    # Ne pas polluer la base de test pendant `manage.py test`
    if 'test' in sys.argv:
        return
    from .management.commands.ensure_admin import ensure_single_admin
    ensure_single_admin()


class AuthenticationConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.authentication'

    def ready(self):
        post_migrate.connect(_ensure_admin_after_migrate, sender=self)
