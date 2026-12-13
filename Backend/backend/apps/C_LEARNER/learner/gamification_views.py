from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .services.gamification import (
    apply_companion_action,
    build_gamification_snapshot,
)


class GamificationSummaryView(APIView):
    """GET /api/gamification/summary/ — real student XP, streaks, badges & companion."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(build_gamification_snapshot(request.user), status=status.HTTP_200_OK)


class GamificationHistoryView(APIView):
    """GET /api/gamification/history/ — verified XP ledger transactions."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        snapshot = build_gamification_snapshot(request.user)
        return Response(snapshot['xp']['transactions'], status=status.HTTP_200_OK)


class GamificationAchievementsView(APIView):
    """GET /api/gamification/achievements/ — all 8 milestone badges with live progress."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        snapshot = build_gamification_snapshot(request.user)
        return Response(snapshot['badges'], status=status.HTTP_200_OK)


class GamificationStreakView(APIView):
    """GET /api/gamification/streak/ — weekly Mon-Sun cadence and current/longest streak."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        snapshot = build_gamification_snapshot(request.user)
        return Response(snapshot['streak'], status=status.HTTP_200_OK)


class GamificationCompanionView(APIView):
    """GET /api/gamification/companion/ — live companion state."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        snapshot = build_gamification_snapshot(request.user)
        return Response(snapshot['companion'], status=status.HTTP_200_OK)


class GamificationCompanionActionView(APIView):
    """POST /api/gamification/companion/action/ — interactive companion response."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        action = str(request.data.get('action', '')).strip().lower()
        if action not in {'encourage', 'train', 'rest', 'celebrate'}:
            return Response(
                {'detail': 'Invalid companion action. Expected encourage, train, rest, or celebrate.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(apply_companion_action(request.user, action), status=status.HTTP_200_OK)
