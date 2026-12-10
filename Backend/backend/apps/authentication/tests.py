from datetime import timedelta
from urllib.parse import parse_qs, urlparse

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import PasswordResetToken

User = get_user_model()


@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    FRONTEND_BASE_URL='http://localhost:3000',
    MAIL_FROM_NAME='EduFocus',
    DEFAULT_FROM_EMAIL='EduFocus <test@example.com>',
)
class AuthenticationFullFlowTests(APITestCase):
    def setUp(self):
        cache.clear()
        mail.outbox.clear()

    def test_register_login_me_patch_password_change_and_logout(self):
        # Register
        res = self.client.post(
            '/api/auth/register/',
            {
                'email': 'student@university.edu',
                'password': 'StrongPassword123!',
                'first_name': 'Nadia',
                'last_name': 'Ben Ali',
            },
            format='json',
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data['user']['email'], 'student@university.edu')
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn('Welcome', mail.outbox[0].subject)

        # Duplicate email rejected
        dup = self.client.post(
            '/api/auth/register/',
            {'email': 'student@university.edu', 'password': 'StrongPassword123!'},
            format='json',
        )
        self.assertEqual(dup.status_code, 400)

        # GET /me/
        me = self.client.get('/api/auth/me/')
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.data['user']['first_name'], 'Nadia')

        # PATCH /me/
        patch = self.client.patch(
            '/api/auth/me/',
            {'first_name': 'Nadia-Updated', 'last_name': 'Mansour'},
            format='json',
        )
        self.assertEqual(patch.status_code, 200)
        self.assertEqual(patch.data['user']['first_name'], 'Nadia-Updated')
        self.assertEqual(patch.data['user']['last_name'], 'Mansour')

        # Change password (wrong current rejected)
        bad_pw = self.client.post(
            '/api/auth/password/change/',
            {'current_password': 'WrongPassword!', 'new_password': 'AnotherStrongPassword9!'},
            format='json',
        )
        self.assertEqual(bad_pw.status_code, 400)

        # Change password (valid)
        ok_pw = self.client.post(
            '/api/auth/password/change/',
            {'current_password': 'StrongPassword123!', 'new_password': 'AnotherStrongPassword9!'},
            format='json',
        )
        self.assertEqual(ok_pw.status_code, 200)
        # Session stays valid after password change
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 200)

        # Logout
        self.assertEqual(self.client.post('/api/auth/logout/').status_code, 200)
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 403)

        # Login with new password succeeds
        login_res = self.client.post(
            '/api/auth/login/',
            {'email': 'student@university.edu', 'password': 'AnotherStrongPassword9!'},
            format='json',
        )
        self.assertEqual(login_res.status_code, 200)

    def test_password_reset_full_flow_one_time_and_expiry(self):
        user = User.objects.create_user(
            username='reset@university.edu',
            email='reset@university.edu',
            password='OldPassword123!',
            first_name='Youssef',
        )

        # Request reset for unknown email returns generic 200 without sending email
        unknown = self.client.post(
            '/api/auth/password-reset/',
            {'email': 'nobody@university.edu'},
            format='json',
        )
        self.assertEqual(unknown.status_code, 200)
        self.assertEqual(len(mail.outbox), 0)

        # Request reset for real user dispatches HTML + text email with token link
        req = self.client.post(
            '/api/auth/password-reset/',
            {'email': 'reset@university.edu'},
            format='json',
        )
        self.assertEqual(req.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        email_msg = mail.outbox[0]
        self.assertEqual(email_msg.to, ['reset@university.edu'])
        self.assertIn('http://localhost:3000/reset-password?token=', email_msg.body)
        self.assertEqual(len(email_msg.alternatives), 1)
        self.assertEqual(email_msg.alternatives[0][1], 'text/html')

        # Extract token from URL
        link_line = next(line for line in email_msg.body.splitlines() if line.startswith('http://localhost:3000/reset-password?'))
        raw_token = parse_qs(urlparse(link_line).query)['token'][0]

        # Validate token endpoint
        val_ok = self.client.get(f'/api/auth/password-reset/validate/?token={raw_token}')
        self.assertEqual(val_ok.status_code, 200)
        self.assertTrue(val_ok.data['valid'])

        val_bad = self.client.get('/api/auth/password-reset/validate/?token=invalid-token-value')
        self.assertEqual(val_bad.status_code, 400)

        # Confirm reset
        confirm = self.client.post(
            '/api/auth/password-reset/confirm/',
            {'token': raw_token, 'password': 'BrandNewPassword789!'},
            format='json',
        )
        self.assertEqual(confirm.status_code, 200)

        # Reusing the same token must fail (one-time use)
        reuse = self.client.post(
            '/api/auth/password-reset/confirm/',
            {'token': raw_token, 'password': 'YetAnotherPassword789!'},
            format='json',
        )
        self.assertEqual(reuse.status_code, 400)

        # Login with new password succeeds; old password fails
        self.assertEqual(
            self.client.post(
                '/api/auth/login/',
                {'email': 'reset@university.edu', 'password': 'OldPassword123!'},
                format='json',
            ).status_code,
            401,
        )
        self.assertEqual(
            self.client.post(
                '/api/auth/login/',
                {'email': 'reset@university.edu', 'password': 'BrandNewPassword789!'},
                format='json',
            ).status_code,
            200,
        )

        # Expired token is rejected
        expired_record, expired_raw = PasswordResetToken.create_for_user(user)
        expired_record.expires_at = timezone.now() - timedelta(minutes=1)
        expired_record.save(update_fields=['expires_at'])
        self.assertEqual(
            self.client.get(f'/api/auth/password-reset/validate/?token={expired_raw}').status_code,
            400,
        )

    @override_settings(
        EMAIL_BACKEND='django.core.mail.backends.smtp.EmailBackend',
        EMAIL_HOST_USER='',
        EMAIL_HOST_PASSWORD='',
    )
    def test_password_reset_returns_503_when_smtp_unconfigured(self):
        res = self.client.post(
            '/api/auth/password-reset/',
            {'email': 'student@university.edu'},
            format='json',
        )
        self.assertEqual(res.status_code, 503)


class EnsureAdminTests(APITestCase):
    def test_creates_single_admin_if_none_exists_and_skips_when_present(self):
        from unittest.mock import patch
        from django.core.management import call_command
        from django.db.models import Q

        User = get_user_model()
        self.assertEqual(User.objects.filter(Q(is_staff=True) | Q(is_superuser=True)).count(), 0)

        with patch.dict('os.environ', {
            'DJANGO_ADMIN_EMAIL': 'admin@athenia.local',
            'DJANGO_ADMIN_PASSWORD': 'StrongTestPassword123!',
        }):
            call_command('ensure_admin')
            admins = User.objects.filter(Q(is_staff=True) | Q(is_superuser=True))
            self.assertEqual(admins.count(), 1)
            admin = admins.first()
            self.assertEqual(admin.email, 'admin@athenia.local')
            self.assertTrue(admin.is_staff)
            self.assertTrue(admin.is_superuser)
            self.assertTrue(admin.check_password('StrongTestPassword123!'))

            # Deuxième appel : aucun deuxième admin créé même si l'email change
            with patch.dict('os.environ', {'DJANGO_ADMIN_EMAIL': 'other@athenia.local'}):
                call_command('ensure_admin')
            self.assertEqual(User.objects.filter(Q(is_staff=True) | Q(is_superuser=True)).count(), 1)


class AdminUserManagementApiTests(APITestCase):
    def setUp(self):
        User = get_user_model()
        self.student = User.objects.create_user(
            username='stu@example.com', email='stu@example.com', password='Password123!', is_staff=False,
        )
        self.admin = User.objects.create_user(
            username='adm@example.com',
            email='adm@example.com',
            password='Password123!',
            is_staff=True,
            is_superuser=True,
        )

    def test_me_exposes_is_staff_and_is_superuser(self):
        self.client.force_authenticate(user=self.student)
        res_stu = self.client.get('/api/auth/me/')
        self.assertEqual(res_stu.status_code, 200)
        self.assertFalse(res_stu.data['user']['is_staff'])
        self.assertFalse(res_stu.data['user']['is_superuser'])

        self.client.force_authenticate(user=self.admin)
        res_adm = self.client.get('/api/auth/me/')
        self.assertEqual(res_adm.status_code, 200)
        self.assertTrue(res_adm.data['user']['is_staff'])
        self.assertTrue(res_adm.data['user']['is_superuser'])

    def test_student_is_forbidden_from_admin_user_management(self):
        self.client.force_authenticate(user=self.student)
        self.assertEqual(self.client.get('/api/auth/admin/users/').status_code, 403)
        self.assertEqual(
            self.client.post('/api/auth/admin/users/', {'email': 'x@example.com', 'password': 'Password123!'}, format='json').status_code,
            403,
        )
        self.assertEqual(
            self.client.patch(f'/api/auth/admin/users/{self.student.pk}/', {'is_staff': True}, format='json').status_code,
            403,
        )
        self.assertEqual(
            self.client.delete(f'/api/auth/admin/users/{self.student.pk}/').status_code,
            403,
        )

    def test_admin_can_list_create_update_and_delete_users(self):
        self.client.force_authenticate(user=self.admin)

        list_res = self.client.get('/api/auth/admin/users/')
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(len(list_res.data['users']), 2)

        create_res = self.client.post(
            '/api/auth/admin/users/',
            {'email': 'newstu@example.com', 'password': 'StrongPassword123!', 'first_name': 'New', 'last_name': 'Stu'},
            format='json',
        )
        self.assertEqual(create_res.status_code, 201)
        new_id = create_res.data['user']['id']

        patch_res = self.client.patch(
            f'/api/auth/admin/users/{new_id}/',
            {'is_active': False},
            format='json',
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertFalse(patch_res.data['user']['is_active'])

        # Admin cannot disable or delete self
        self.assertEqual(
            self.client.patch(f'/api/auth/admin/users/{self.admin.pk}/', {'is_active': False}, format='json').status_code,
            400,
        )
        self.assertEqual(
            self.client.delete(f'/api/auth/admin/users/{self.admin.pk}/').status_code,
            400,
        )

        del_res = self.client.delete(f'/api/auth/admin/users/{new_id}/')
        self.assertEqual(del_res.status_code, 204)
