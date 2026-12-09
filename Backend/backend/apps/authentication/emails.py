from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string


class EmailNotConfiguredError(RuntimeError):
    """Raised when SMTP email dispatch is requested but Gmail SMTP credentials are missing."""


def is_email_configured() -> bool:
    backend = getattr(settings, 'EMAIL_BACKEND', '')
    if 'locmem' in backend or 'console' in backend or 'filebased' in backend:
        return True
    return bool(getattr(settings, 'EMAIL_HOST_USER', '') and getattr(settings, 'EMAIL_HOST_PASSWORD', ''))


def send_password_reset_email(user, reset_url: str, expiry_minutes: int) -> None:
    if not is_email_configured():
        raise EmailNotConfiguredError(
            'Email delivery is not configured. Set MAIL_USER and MAIL_APP_PASSWORD in Backend/backend/.env.'
        )

    brand_name = getattr(settings, 'MAIL_FROM_NAME', 'Athenia')
    display_name = user.first_name or user.email.split('@')[0]
    context = {
        'brand_name': brand_name,
        'display_name': display_name,
        'reset_url': reset_url,
        'expiry_minutes': expiry_minutes,
    }
    subject = f'Reset your {brand_name} password'
    text_body = render_to_string('authentication/emails/password_reset.txt', context)
    html_body = render_to_string('authentication/emails/password_reset.html', context)

    message = EmailMultiAlternatives(
        subject=subject,
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[user.email],
    )
    message.attach_alternative(html_body, 'text/html')
    message.send(fail_silently=False)


def send_welcome_email_if_configured(user) -> bool:
    """Send a welcome email if SMTP is configured; never raises to avoid blocking signup."""
    if not is_email_configured():
        return False
    try:
        brand_name = getattr(settings, 'MAIL_FROM_NAME', 'Athenia')
        display_name = user.first_name or user.email.split('@')[0]
        dashboard_url = f"{getattr(settings, 'FRONTEND_BASE_URL', 'http://localhost:3000')}/dashboard"
        context = {
            'brand_name': brand_name,
            'display_name': display_name,
            'dashboard_url': dashboard_url,
        }
        subject = f'Welcome to {brand_name}'
        text_body = render_to_string('authentication/emails/welcome.txt', context)
        html_body = render_to_string('authentication/emails/welcome.html', context)

        message = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[user.email],
        )
        message.attach_alternative(html_body, 'text/html')
        message.send(fail_silently=False)
        return True
    except Exception:
        return False
