import hashlib
import secrets
from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone


class PasswordResetToken(models.Model):
    """One-time, time-limited password reset token storing only a SHA-256 hash."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='password_reset_tokens',
    )
    token_hash = models.CharField(max_length=64, unique=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']

    @staticmethod
    def hash_token(raw_token: str) -> str:
        return hashlib.sha256(raw_token.encode('utf-8')).hexdigest()

    @classmethod
    def create_for_user(cls, user, expiry_minutes: int | None = None):
        if expiry_minutes is None:
            expiry_minutes = getattr(settings, 'PASSWORD_RESET_TOKEN_EXPIRY_MINUTES', 30)
        now = timezone.now()
        # Invalidate any previously issued unused tokens for this user
        cls.objects.filter(user=user, used_at__isnull=True).update(used_at=now)
        raw_token = secrets.token_urlsafe(32)
        instance = cls.objects.create(
            user=user,
            token_hash=cls.hash_token(raw_token),
            expires_at=now + timedelta(minutes=expiry_minutes),
        )
        return instance, raw_token

    @classmethod
    def get_valid(cls, raw_token: str):
        if not raw_token or len(raw_token) < 16:
            return None
        token_hash = cls.hash_token(raw_token.strip())
        now = timezone.now()
        return (
            cls.objects.select_related('user')
            .filter(
                token_hash=token_hash,
                used_at__isnull=True,
                expires_at__gt=now,
                user__is_active=True,
            )
            .first()
        )

    def mark_used(self):
        now = timezone.now()
        self.used_at = now
        self.save(update_fields=['used_at'])
        # Ensure all other unused tokens for this user are also invalidated
        PasswordResetToken.objects.filter(user=self.user, used_at__isnull=True).exclude(pk=self.pk).update(used_at=now)
