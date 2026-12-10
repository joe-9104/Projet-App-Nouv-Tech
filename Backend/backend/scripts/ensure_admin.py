"""Script autonome de vérification/création du compte administrateur unique au démarrage."""
import os
import sys
from pathlib import Path

import django


def main():
    backend_dir = Path(__file__).resolve().parent.parent
    if str(backend_dir) not in sys.path:
        sys.path.insert(0, str(backend_dir))

    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend_django_server.settings')
    django.setup()

    from apps.authentication.management.commands.ensure_admin import ensure_single_admin

    admin_user, created = ensure_single_admin()
    if created:
        print(f"[ensure_admin] Compte administrateur unique créé : {admin_user.email}")
    else:
        print(f"[ensure_admin] Compte administrateur déjà existant : {admin_user.email}")


if __name__ == '__main__':
    main()
