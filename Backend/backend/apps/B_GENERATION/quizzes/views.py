from dataclasses import asdict

from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.authentication import BasicAuthentication, SessionAuthentication
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.B_GENERATION.generation.learner_contracts import course_key_for
from apps.B_GENERATION.generation.models import GenerationRequest
from apps.B_GENERATION.generation.services.profile import get_profile_provider

from .models import QuizActivity
from .models import QuizAttempt
from .serializers import (
    QuizCheckSerializer,
    QuizGenerateSerializer,
    QuizSubmitSerializer,
    serialize_attempt,
    serialize_generation,
    serialize_history,
    serialize_quiz,
)
from .services.grading import SubmissionError, check_answer, submit_attempt
from .services.quiz_generator import generate_quiz


class _Base:
    authentication_classes = [SessionAuthentication, BasicAuthentication]
    permission_classes = [IsAuthenticated]


class QuizGenerateView(_Base, generics.GenericAPIView):
    """POST : genere un QCM (general si 1re fois sur le cours, sinon cible sur les faiblesses)."""

    serializer_class = QuizGenerateSerializer

    def get_queryset(self):
        return GenerationRequest.objects.none()

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        gen_request = GenerationRequest.objects.create(
            owner=request.user,
            kind=GenerationRequest.Kind.QUIZ,
            query=data['query'],
            scope=data.get('scope') or {},
            params={
                'num_questions': data['num_questions'],
                'difficulty': data.get('difficulty') or None,
                'question_type': data['question_type'],
                'formats': data['formats'],
                'mode': data['mode'],
            },
        )
        generate_quiz(gen_request)
        gen_request.refresh_from_db()
        return Response(serialize_generation(gen_request), status=status.HTTP_201_CREATED)


class QuizListView(_Base, APIView):
    """GET : mes quiz, du plus recent au plus ancien."""

    def get(self, request):
        activities = QuizActivity.objects.filter(owner=request.user)
        return Response([
            {
                'id': str(a.id), 'title': a.title, 'course_key': a.course_key, 'mode': a.mode,
                'difficulty': a.difficulty, 'created_at': a.created_at.isoformat(),
                'attempts': a.attempts.filter(owner=request.user).count(),
            }
            for a in activities
        ])


class QuizDetailView(_Base, APIView):
    """GET : un quiz, sans les bonnes reponses."""

    def get(self, request, pk):
        return Response(serialize_quiz(get_object_or_404(QuizActivity, pk=pk, owner=request.user)))


class QuizSubmitView(_Base, generics.GenericAPIView):
    """POST : soumet les reponses, corrige, enregistre le detail et met a jour le profil."""

    serializer_class = QuizSubmitSerializer

    def get_queryset(self):
        return QuizActivity.objects.none()

    def post(self, request, pk):
        activity = get_object_or_404(QuizActivity, pk=pk, owner=request.user)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            result = submit_attempt(
                activity, request.user, serializer.validated_data['answers'],
                duration_seconds=serializer.validated_data.get('duration_seconds'),
                flagged_question_ids=serializer.validated_data.get('flagged_question_ids'),
            )
        except SubmissionError as exc:
            raise ValidationError({'answers': [str(exc)]})
        return Response(result, status=status.HTTP_201_CREATED)


class QuizCheckView(_Base, generics.GenericAPIView):
    """POST : verification immediate d'une question (renvoie la bonne reponse et l'explication)."""

    serializer_class = QuizCheckSerializer

    def get_queryset(self):
        return QuizActivity.objects.none()

    def post(self, request, pk, question_id):
        activity = get_object_or_404(QuizActivity, pk=pk, owner=request.user)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        choice_ids = data.get('choice_ids') or ([data['choice_id']] if data.get('choice_id') else [])
        try:
            return Response(check_answer(activity, question_id, choice_ids))
        except SubmissionError as exc:
            raise ValidationError({'detail': [str(exc)]})


class QuizHistoryView(_Base, APIView):
    """GET : mon historique d'evaluations (une ligne par tentative corrigee)."""

    def get(self, request):
        attempts = (
            QuizAttempt.objects.filter(owner=request.user, status=QuizAttempt.Status.CORRECTED)
            .select_related('activity').prefetch_related('answers__result').order_by('-submitted_at')
        )
        document_id = request.query_params.get('document_id')
        if document_id:
            attempts = attempts.filter(activity__course_key=document_id)
        return Response(serialize_history(attempts))


class QuizAttemptDetailView(_Base, APIView):
    """GET : une tentative avec la correction detaillee de chaque question."""

    def get(self, request, pk):
        attempt = get_object_or_404(QuizAttempt.objects.select_related('activity'), pk=pk, owner=request.user)
        return Response(serialize_attempt(attempt))


class QuizResultsView(_Base, APIView):
    """GET : correction de ma derniere tentative sur ce quiz."""

    def get(self, request, pk):
        attempt = (
            QuizAttempt.objects.select_related('activity')
            .filter(activity_id=pk, owner=request.user, status=QuizAttempt.Status.CORRECTED)
            .order_by('-attempt_number').first()
        )
        if attempt is None:
            get_object_or_404(QuizActivity, pk=pk, owner=request.user)
            return Response({'detail': 'Aucune tentative corrigee pour ce quiz.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(serialize_attempt(attempt))


class LearnerProfileView(_Base, APIView):
    """GET ?course_key=... : le profil de l'etudiant tel que B le voit (utile pour verifier C)."""

    def get(self, request):
        course_key = request.query_params.get('course_key') or course_key_for({})
        profile = get_profile_provider().get_profile(request.user, course_key)
        return Response(asdict(profile))
