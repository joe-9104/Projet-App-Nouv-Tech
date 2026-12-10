from django.urls import path

from .views import (
    AdminUserDetailView,
    AdminUserListCreateView,
    ChangePasswordView,
    CsrfView,
    GoogleLoginView,
    LoginView,
    LogoutView,
    MeView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    PasswordResetValidateView,
    RegisterView,
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='auth-register'),
    path('login/', LoginView.as_view(), name='auth-login'),
    path('logout/', LogoutView.as_view(), name='auth-logout'),
    path('me/', MeView.as_view(), name='auth-me'),
    path('password/change/', ChangePasswordView.as_view(), name='auth-password-change'),
    path('password-reset/', PasswordResetRequestView.as_view(), name='auth-password-reset'),
    path('password-reset/validate/', PasswordResetValidateView.as_view(), name='auth-password-reset-validate'),
    path('password-reset/confirm/', PasswordResetConfirmView.as_view(), name='auth-password-reset-confirm'),
    path('google/', GoogleLoginView.as_view(), name='auth-google'),
    path('csrf/', CsrfView.as_view(), name='auth-csrf'),
    path('admin/users/', AdminUserListCreateView.as_view(), name='auth-admin-users'),
    path('admin/users/<int:pk>/', AdminUserDetailView.as_view(), name='auth-admin-user-detail'),
]
