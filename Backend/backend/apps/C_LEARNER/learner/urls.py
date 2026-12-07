from django.urls import path

from .views import LearningProfileView, RecommendationsView

# Routes du système C (préfixe : /api/learning/). Propriétaire : C2.
urlpatterns = [
    path('profile/', LearningProfileView.as_view(), name='learning-profile'),
    path('recommendations/', RecommendationsView.as_view(), name='learning-recommendations'),
]