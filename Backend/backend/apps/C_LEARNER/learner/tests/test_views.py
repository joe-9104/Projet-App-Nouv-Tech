# Propriétaire : C2. Tests des routes /api/learning/ (sans base de données).
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.C_LEARNER.learner.contracts import Observation
from apps.C_LEARNER.learner.views import LearningProfileView, RecommendationsView

LOAD = "apps.C_LEARNER.learner.views.load_observations"


def call(view, url, user=None):
    request = APIRequestFactory().get(url)
    if user is not None:
        force_authenticate(request, user=user)
    return view.as_view()(request)


class LearningViewsTest(SimpleTestCase):
    def setUp(self):
        self.user = get_user_model()(username="etudiant")

    def test_anonymous_is_rejected(self):
        self.assertEqual(call(LearningProfileView, "/api/learning/profile/").status_code, 403)
        self.assertEqual(call(RecommendationsView, "/api/learning/recommendations/").status_code, 403)

    @patch(LOAD, return_value=[])
    def test_profile_without_data_is_empty(self, _):
        r = call(LearningProfileView, "/api/learning/profile/", self.user)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data, {"concepts": []})

    @patch(LOAD, return_value=[Observation("C01", True, True, "high")] * 3)
    def test_profile_with_data(self, _):
        r = call(LearningProfileView, "/api/learning/profile/", self.user)
        concept = r.data["concepts"][0]
        self.assertEqual(concept["concept_code"], "C01")
        self.assertEqual(concept["mastery"], 1.0)
        self.assertEqual(concept["confidence"], "medium")

    @patch(LOAD, return_value=[])
    def test_cold_start_recommendation(self, _):
        r = call(RecommendationsView, "/api/learning/recommendations/", self.user)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["recommendations"][0]["action"], "diagnostic")

    @patch(LOAD, return_value=[Observation("C01", False, True, "high")] * 6
           + [Observation("C02", True, True, "high")] * 6)
    def test_focus_parameter(self, _):
        r = call(RecommendationsView, "/api/learning/recommendations/?concepts=C02", self.user)
        codes = [x["concept_code"] for x in r.data["recommendations"]]
        self.assertEqual(codes, ["C02"])