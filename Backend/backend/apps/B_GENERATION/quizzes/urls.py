from django.urls import path

from .views import (
    LearnerProfileView,
    QuizAttemptDetailView,
    QuizCheckView,
    QuizHistoryView,
    QuizResultsView,
    QuizDetailView,
    QuizGenerateView,
    QuizListView,
    QuizSubmitView,
)

urlpatterns = [
    path('', QuizListView.as_view(), name='quiz-list'),
    path('generate/', QuizGenerateView.as_view(), name='quiz-generate'),
    path('profile/', LearnerProfileView.as_view(), name='learner-profile'),
    path('history/', QuizHistoryView.as_view(), name='quiz-history'),
    path('attempts/<uuid:pk>/', QuizAttemptDetailView.as_view(), name='quiz-attempt-detail'),
    path('<uuid:pk>/', QuizDetailView.as_view(), name='quiz-detail'),
    path('<uuid:pk>/submit/', QuizSubmitView.as_view(), name='quiz-submit'),
    path('<uuid:pk>/questions/<int:question_id>/check/', QuizCheckView.as_view(), name='quiz-check'),
    path('<uuid:pk>/results/', QuizResultsView.as_view(), name='quiz-results'),
]
