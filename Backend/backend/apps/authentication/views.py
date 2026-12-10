import logging
from urllib.parse import urlencode

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model, login, logout, update_session_auth_hash
from django.db.models import Q
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.utils.crypto import get_random_string
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .emails import EmailNotConfiguredError, is_email_configured, send_password_reset_email, send_welcome_email_if_configured
from .models import PasswordResetToken
from .serializers import (
    AdminUserCreateSerializer,
    AdminUserSerializer,
    AdminUserUpdateSerializer,
    ChangePasswordSerializer,
    GoogleLoginSerializer,
    LoginSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    RegisterSerializer,
    UpdateMeSerializer,
    UserSerializer,
)

logger = logging.getLogger(__name__)
User = get_user_model()
logger = logging.getLogger(__name__)


def user_payload(user):
    return UserSerializer(user).data


class CsrfView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response({'csrfToken': get_token(request)})


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_register'

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
        user = serializer.save()
        login(request, user)
        send_welcome_email_if_configured(user)
        return Response({'user': user_payload(user)}, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_login'

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({'error': 'Invalid credentials.'}, status=status.HTTP_400_BAD_REQUEST)
        email = serializer.validated_data['email'].strip().lower()
        password = serializer.validated_data['password']
        user = User.objects.filter(email__iexact=email).first()
        authenticated = authenticate(request, username=user.username, password=password) if user else None
        if authenticated is None or not authenticated.is_active:
            return Response({'error': 'Invalid credentials.'}, status=status.HTTP_401_UNAUTHORIZED)
        login(request, authenticated)
        if authenticated.is_staff or authenticated.is_superuser:
            logger.info(
                "[ADMIN] Connexion administrateur: email=%s id=%s is_staff=%s is_superuser=%s",
                authenticated.email,
                authenticated.pk,
                authenticated.is_staff,
                authenticated.is_superuser,
            )
        return Response({'user': user_payload(authenticated)})


class LogoutView(APIView):
    def post(self, request):
        if getattr(request.user, 'is_authenticated', False) and (request.user.is_staff or request.user.is_superuser):
            logger.info("[ADMIN] Déconnexion administrateur: email=%s id=%s", request.user.email, request.user.pk)
        logout(request)
        return Response({'detail': 'Logged out.'})


class MeView(APIView):
    def get(self, request):
        return Response({'user': user_payload(request.user)})

    def patch(self, request):
        serializer = UpdateMeSerializer(data=request.data, context={'user': request.user})
        if not serializer.is_valid():
            return Response({'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
        data = serializer.validated_data
        update_fields = []
        if 'first_name' in data:
            request.user.first_name = data['first_name'].strip()
            update_fields.append('first_name')
        if 'last_name' in data:
            request.user.last_name = data['last_name'].strip()
            update_fields.append('last_name')
        if 'email' in data:
            request.user.email = data['email']
            update_fields.append('email')
        if update_fields:
            request.user.save(update_fields=update_fields)
        return Response({'user': user_payload(request.user)})


class ChangePasswordView(APIView):
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={'user': request.user})
        if not serializer.is_valid():
            return Response({'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save(update_fields=['password'])
        update_session_auth_hash(request, request.user)
        return Response({'detail': 'Password updated successfully.'})


class PasswordResetRequestView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_password_reset'

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

        if not is_email_configured():
            return Response(
                {'error': 'Email delivery is not configured on the server. Please configure Gmail SMTP credentials.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        email = serializer.validated_data['email'].strip().lower()
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user is not None:
            expiry_minutes = getattr(settings, 'PASSWORD_RESET_TOKEN_EXPIRY_MINUTES', 30)
            _, raw_token = PasswordResetToken.create_for_user(user, expiry_minutes=expiry_minutes)
            frontend_url = getattr(settings, 'FRONTEND_BASE_URL', 'http://localhost:3000').rstrip('/')
            reset_url = f'{frontend_url}/reset-password?{urlencode({"token": raw_token})}'
            try:
                send_password_reset_email(user, reset_url, expiry_minutes)
            except EmailNotConfiguredError as exc:
                return Response({'error': str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
            except Exception:
                logger.exception('Failed to dispatch password reset email via SMTP.')
                return Response(
                    {'error': 'Could not send the password reset email right now. Please try again later.'},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )

        return Response(
            {'detail': 'If an account exists for that email address, a password recovery link has been sent.'},
            status=status.HTTP_200_OK,
        )


class PasswordResetValidateView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request):
        raw_token = request.query_params.get('token', '')
        record = PasswordResetToken.get_valid(raw_token)
        if record is None:
            return Response(
                {'valid': False, 'error': 'This password reset link is invalid or has expired.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response({'valid': True}, status=status.HTTP_200_OK)


class PasswordResetConfirmView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_password_confirm'

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

        record = PasswordResetToken.get_valid(serializer.validated_data['token'])
        if record is None:
            return Response(
                {'error': 'This password reset link is invalid or has expired.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = record.user
        user.set_password(serializer.validated_data['password'])
        user.save(update_fields=['password'])
        record.mark_used()
        return Response({'detail': 'Your password has been reset. You can now sign in.'}, status=status.HTTP_200_OK)


class GoogleLoginView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = GoogleLoginSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({'error': 'Invalid Google credential.'}, status=status.HTTP_400_BAD_REQUEST)
        client_id = settings.GOOGLE_OAUTH_CLIENT_ID
        if not client_id:
            return Response({'error': 'Google OAuth is not configured.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        try:
            from google.oauth2 import id_token
            from google.auth.transport import requests as google_requests
            identity = id_token.verify_oauth2_token(
                serializer.validated_data['credential'],
                google_requests.Request(),
                client_id,
            )
        except Exception:
            return Response({'error': 'Invalid or expired Google credential.'}, status=status.HTTP_401_UNAUTHORIZED)

        email = identity.get('email')
        email_verified = identity.get('email_verified') is True
        if not email or not email_verified:
            return Response({'error': 'A verified Google email is required.'}, status=status.HTTP_400_BAD_REQUEST)

        email = email.strip().lower()
        user = User.objects.filter(email__iexact=email).first()
        if user is not None:
            if not user.is_active:
                return Response({'error': 'Account is disabled.'}, status=status.HTTP_403_FORBIDDEN)
        else:
            username = email
            suffix = 1
            while User.objects.filter(username=username).exists():
                username = f'{email}_{suffix}'
                suffix += 1
            user = User.objects.create_user(
                username=username,
                email=email,
                first_name=identity.get('given_name', ''),
                last_name=identity.get('family_name', ''),
                password=get_random_string(64),
            )

        login(request, user)
        return Response({'user': user_payload(user)})


class AdminUserListCreateView(APIView):
    """GET / POST /api/auth/admin/users/ : gestion des comptes (admin uniquement)."""
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        qs = User.objects.all().order_by('-date_joined', '-id')
        q = (request.query_params.get('q') or '').strip()
        if q:
            qs = qs.filter(
                Q(email__icontains=q)
                | Q(first_name__icontains=q)
                | Q(last_name__icontains=q)
                | Q(username__icontains=q)
            )
        return Response({'users': AdminUserSerializer(qs, many=True).data})

    def post(self, request):
        serializer = AdminUserCreateSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
        user = serializer.save()
        logger.info(
            "[ADMIN:%s] Utilisateur créé: email=%s id=%s is_staff=%s is_active=%s",
            request.user.email, user.email, user.pk, user.is_staff, user.is_active,
        )
        return Response({'user': AdminUserSerializer(user).data}, status=status.HTTP_201_CREATED)


class AdminUserDetailView(APIView):
    """PATCH / DELETE /api/auth/admin/users/<pk>/ (admin uniquement)."""
    permission_classes = [permissions.IsAdminUser]

    def patch(self, request, pk):
        target = get_object_or_404(User, pk=pk)
        serializer = AdminUserUpdateSerializer(data=request.data, context={'target_user': target})
        if not serializer.is_valid():
            return Response({'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        if target.pk == request.user.pk:
            if data.get('is_active') is False:
                return Response(
                    {'error': 'Vous ne pouvez pas désactiver votre propre compte administrateur.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if data.get('is_staff') is False:
                return Response(
                    {'error': 'Vous ne pouvez pas retirer vos propres droits administrateur.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        update_fields = []
        for field in ('first_name', 'last_name', 'email', 'is_staff', 'is_active'):
            if field in data:
                val = data[field].strip() if isinstance(data[field], str) else data[field]
                setattr(target, field, val)
                update_fields.append(field)

        if update_fields:
            target.save(update_fields=update_fields)
            logger.info(
                "[ADMIN:%s] Utilisateur modifié: email=%s id=%s fields=%s",
                request.user.email, target.email, target.pk, update_fields,
            )
        return Response({'user': AdminUserSerializer(target).data})

    def delete(self, request, pk):
        target = get_object_or_404(User, pk=pk)
        if target.pk == request.user.pk:
            return Response(
                {'error': 'Vous ne pouvez pas supprimer votre propre compte administrateur.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        email = target.email
        target.delete()
        logger.info("[ADMIN:%s] Utilisateur supprimé: email=%s id=%s", request.user.email, email, pk)
        return Response(status=status.HTTP_204_NO_CONTENT)
