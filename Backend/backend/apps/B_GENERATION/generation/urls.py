from django.urls import path

from .views import GenerationRequestDetailView, GenerationRequestListCreateView

urlpatterns = [
    path('requests/', GenerationRequestListCreateView.as_view(), name='generation-request-create'),
    path('requests/<uuid:pk>/', GenerationRequestDetailView.as_view(), name='generation-request-detail'),
]
