from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.authentication import BasicAuthentication, SessionAuthentication
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import GenerationRequest
from .serializers import GenerationRequestCreateSerializer, serialize_request
from .services.content_generator import generate_text_content


class GenerationRequestListCreateView(generics.GenericAPIView):
    """POST : cree une demande de resume/explication et lance la generation."""

    authentication_classes = [SessionAuthentication, BasicAuthentication]
    permission_classes = [IsAuthenticated]
    serializer_class = GenerationRequestCreateSerializer  # affiche un formulaire dans le navigateur

    def get_queryset(self):
        return GenerationRequest.objects.none()

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        gen_request = GenerationRequest.objects.create(owner=request.user, **serializer.validated_data)
        generate_text_content(gen_request)
        gen_request.refresh_from_db()
        return Response(serialize_request(gen_request), status=status.HTTP_201_CREATED)


class GenerationRequestDetailView(APIView):
    """GET : consulte une demande (seulement la sienne)."""

    authentication_classes = [SessionAuthentication, BasicAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        gen_request = get_object_or_404(GenerationRequest, pk=pk, owner=request.user)
        return Response(serialize_request(gen_request))
