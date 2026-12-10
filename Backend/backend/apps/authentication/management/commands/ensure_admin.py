import logging
import os
from typing import Optional, Tuple

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db.models import Q

logger = logging.getLogger(__name__)


def ensure_single_admin() -> Tuple[Optional[object], bool]:
    """Vérifie s'il existe déjà un compte administrateur; sinon en crée un unique.

    Retourne (user, created). Si un admin (is_staff=True ou is_superuser=True)
    existe déjà, retourne (existing_admin, False) sans en créer un second.
    """
    User = get_user_model()
    logger.info("[ADMIN] Vérification de l'existence d'un compte administrateur...")
    existing_admin = (
        User.objects.filter(Q(is_staff=True) | Q(is_superuser=True))
        .order_by('pk')
        .first()
    )
    if existing_admin is not None:
        logger.info(
            "[ADMIN] Compte administrateur actif: email=%s id=%s is_staff=%s is_superuser=%s is_active=%s",
            existing_admin.email,
            existing_admin.pk,
            existing_admin.is_staff,
            existing_admin.is_superuser,
            existing_admin.is_active,
        )
        return existing_admin, False

    email = (os.environ.get('DJANGO_ADMIN_EMAIL') or 'admin@athenia.local').strip().lower()
    password = os.environ.get('DJANGO_ADMIN_PASSWORD') or 'AdminAthenia2026!'
    first_name = (os.environ.get('DJANGO_ADMIN_FIRST_NAME') or 'Admin').strip()
    last_name = (os.environ.get('DJANGO_ADMIN_LAST_NAME') or 'Athenia').strip()

    existing_user = User.objects.filter(Q(email__iexact=email) | Q(username=email)).first()
    if existing_user is not None:
        existing_user.is_staff = True
        existing_user.is_superuser = True
        existing_user.save(update_fields=['is_staff', 'is_superuser'])
        logger.info(
            "[ADMIN] Utilisateur existant promu administrateur: email=%s id=%s is_staff=%s is_superuser=%s",
            existing_user.email,
            existing_user.pk,
            existing_user.is_staff,
            existing_user.is_superuser,
        )
        return existing_user, False

    admin_user = User.objects.create_superuser(
        username=email,
        email=email,
        password=password,
        first_name=first_name,
        last_name=last_name,
    )
    logger.info(
        "[ADMIN] Compte administrateur unique créé: email=%s id=%s is_staff=%s is_superuser=%s is_active=%s",
        admin_user.email,
        admin_user.pk,
        admin_user.is_staff,
        admin_user.is_superuser,
        admin_user.is_active,
    )
    return admin_user, True


class Command(BaseCommand):
    help = "Vérifie qu'un compte administrateur existe et le crée s'il n'y en a aucun."

    def handle(self, *args, **options):
        admin_user, created = ensure_single_admin()
        if created:
            self.stdout.write(
                self.style.SUCCESS(
                    f"[ADMIN] Compte administrateur unique créé : {admin_user.email} (id={admin_user.pk})"
                )
            )
        else:
            self.stdout.write(
                f"[ADMIN] Compte administrateur déjà existant : {admin_user.email} "
                f"(id={admin_user.pk}, is_staff={admin_user.is_staff}, is_superuser={admin_user.is_superuser}, is_active={admin_user.is_active})"
            )
