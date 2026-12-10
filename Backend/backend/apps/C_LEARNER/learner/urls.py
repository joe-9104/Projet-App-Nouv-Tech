from django.urls import path

from .views import (
    AdminQuizMonitoringDetailView,
    AdminQuizMonitoringListView,
    AdminRejectedObservationListView,
    ConceptDetailView,
    ConceptListCreateView,
    ConceptProposalApproveExistingView,
    ConceptProposalCreateConceptView,
    ConceptProposalListView,
    ConceptProposalRejectView,
    LearningObservationListView,
    LearningProfileView,
    QuestionConceptDetailView,
    QuestionConceptListCreateView,
    RecommendationsView,
)

# Routes du système C (préfixe : /api/learning/).
urlpatterns = [
    path('profile/', LearningProfileView.as_view(), name='learning-profile'),
    path('recommendations/', RecommendationsView.as_view(), name='learning-recommendations'),
    path('observations/', LearningObservationListView.as_view(), name='learning-observations'),
    path('concepts/', ConceptListCreateView.as_view(), name='learning-concepts'),
    path('concepts/<int:pk>/', ConceptDetailView.as_view(), name='learning-concept-detail'),
    path('proposals/', ConceptProposalListView.as_view(), name='learning-proposals'),
    path(
        'proposals/<int:pk>/approve-existing/',
        ConceptProposalApproveExistingView.as_view(),
        name='learning-proposal-approve-existing',
    ),
    path(
        'proposals/<int:pk>/create-concept/',
        ConceptProposalCreateConceptView.as_view(),
        name='learning-proposal-create-concept',
    ),
    path(
        'proposals/<int:pk>/reject/',
        ConceptProposalRejectView.as_view(),
        name='learning-proposal-reject',
    ),
    path('question-concepts/', QuestionConceptListCreateView.as_view(), name='learning-question-concepts'),
    path(
        'question-concepts/<int:pk>/',
        QuestionConceptDetailView.as_view(),
        name='learning-question-concept-detail',
    ),
    path(
        'admin/rejected-observations/',
        AdminRejectedObservationListView.as_view(),
        name='learning-admin-rejected-observations',
    ),
    path(
        'admin/quizzes/',
        AdminQuizMonitoringListView.as_view(),
        name='learning-admin-quizzes',
    ),
    path(
        'admin/quizzes/<uuid:pk>/',
        AdminQuizMonitoringDetailView.as_view(),
        name='learning-admin-quiz-detail',
    ),
]
