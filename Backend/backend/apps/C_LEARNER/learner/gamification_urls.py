from django.urls import path

from .gamification_views import (
    GamificationAchievementsView,
    GamificationCompanionActionView,
    GamificationCompanionView,
    GamificationHistoryView,
    GamificationStreakView,
    GamificationSummaryView,
)

# Routes de gamification (/api/gamification/)
urlpatterns = [
    path('summary/', GamificationSummaryView.as_view(), name='gamification-summary'),
    path('history/', GamificationHistoryView.as_view(), name='gamification-history'),
    path('achievements/', GamificationAchievementsView.as_view(), name='gamification-achievements'),
    path('streak/', GamificationStreakView.as_view(), name='gamification-streak'),
    path('companion/', GamificationCompanionView.as_view(), name='gamification-companion'),
    path('companion/action/', GamificationCompanionActionView.as_view(), name='gamification-companion-action'),
]
