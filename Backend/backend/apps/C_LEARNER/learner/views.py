# Propriétaire : C2.
# Exposition du profil (LEARN-04, à confirmer avec C1) et des recommandations (REC-02).
# L'utilisateur vient toujours de request.user, jamais d'un identifiant dans l'URL.
from dataclasses import asdict

from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from .services.mastery import estimate_all
from .services.profile import load_observations
from .services.recommendations import recommend


class LearningProfileView(APIView):
    """GET /api/learning/profile/ : maîtrise et confiance par concept."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        estimates = estimate_all(load_observations(request.user))
        return Response({"concepts": [asdict(e) for e in estimates]})


class RecommendationsView(APIView):
    """GET /api/learning/recommendations/[?concepts=C01,C02]

    Le paramètre `concepts` traduit une demande explicite de l'étudiant.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        raw = request.query_params.get("concepts")
        focus = [c.strip() for c in raw.split(",") if c.strip()] if raw else None
        estimates = estimate_all(load_observations(request.user))
        recommendations = recommend(estimates, focus_concepts=focus)
        return Response({"recommendations": [r.to_dict() for r in recommendations]})