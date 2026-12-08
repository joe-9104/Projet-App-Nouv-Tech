# Propriétaire : C2.
# Exposition du profil (LEARN-04, à confirmer avec C1) et des recommandations (REC-02).
# L'utilisateur vient toujours de request.user, jamais d'un identifiant dans l'URL.
from dataclasses import asdict

from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Concept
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
    Le paramètre `catalog=true` ajoute les concepts du catalogue de C1 jamais
    observés (ils reçoivent un diagnostic). Désactivé par défaut : sans lui, un
    nouvel étudiant reçoit un seul diagnostic global (démarrage à froid).
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        raw = request.query_params.get("concepts")
        focus = [c.strip() for c in raw.split(",") if c.strip()] if raw else None
        estimates = estimate_all(load_observations(request.user))
        catalog = None
        if request.query_params.get("catalog", "").lower() in ("1", "true", "yes"):
            catalog = list(Concept.objects.order_by("code").values_list("code", flat=True))
        recommendations = recommend(estimates, catalog_codes=catalog, focus_concepts=focus)
        return Response({"recommendations": [r.to_dict() for r in recommendations]})