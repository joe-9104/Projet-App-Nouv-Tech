# Exposition du profil (LEARN-04), des recommandations (REC-02),
# du catalogue/modération (LEARN-01) et de l'historique détaillé (LEARN-02).
import logging
from dataclasses import asdict

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils.dateparse import parse_date
from rest_framework import permissions, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.B_GENERATION.quizzes.models import Question, QuizActivity

from .models import Concept, ConceptProposal, LearningObservation, QuestionConcept
from .serializers import (
    ConceptProposalSerializer,
    ConceptSerializer,
    ProposalApproveExistingSerializer,
    ProposalCreateConceptSerializer,
    QuestionConceptSerializer,
    serialize_observation,
)
from .services.concepts import (
    approve_proposal_create_concept,
    approve_proposal_with_existing_concept,
    link_question_to_concept,
    normalize_concept_code,
    reject_proposal,
)
from .services.mastery import estimate_all
from .services.profile import load_observations
from .services.recommendations import recommend

logger = logging.getLogger(__name__)


class LearningProfileView(APIView):
    """GET /api/learning/profile/ : maîtrise et confiance par concept."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        estimates = estimate_all(load_observations(request.user))
        logger.info("[C][PROFILE][GET] student_id=%s concepts=%d", request.user.pk, len(estimates))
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


class ConceptPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100


_ALLOWED_CONCEPT_ORDERING = frozenset({
    "code", "-code",
    "nom", "-nom",
    "created_at", "-created_at",
    "question_count", "-question_count",
})


class ConceptListCreateView(APIView):
    """GET /api/learning/concepts/ (paginé, filtrable, triable, auth) | POST (admin)."""

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.IsAuthenticated()]
        return [permissions.IsAdminUser()]

    def get(self, request):
        qs = Concept.objects.annotate(
            question_count=Count("question_links", distinct=True),
            observation_count=Count("learning_observations", distinct=True),
        )

        search = (
            request.query_params.get("search")
            or request.query_params.get("q")
            or ""
        ).strip()
        if search:
            qs = qs.filter(
                Q(code__icontains=search)
                | Q(nom__icontains=search)
                | Q(description__icontains=search)
                | Q(aliases__icontains=search)
            )

        has_questions = (request.query_params.get("has_questions") or "").strip().lower()
        if has_questions in ("true", "1", "yes"):
            qs = qs.filter(question_count__gt=0)
        elif has_questions in ("false", "0", "no"):
            qs = qs.filter(question_count=0)

        has_aliases = (request.query_params.get("has_aliases") or "").strip().lower()
        if has_aliases in ("true", "1", "yes"):
            qs = qs.exclude(aliases=[])
        elif has_aliases in ("false", "0", "no"):
            qs = qs.filter(aliases=[])

        created_after = (request.query_params.get("created_after") or "").strip()
        if created_after:
            parsed_after = parse_date(created_after)
            if parsed_after is not None:
                qs = qs.filter(created_at__date__gte=parsed_after)

        created_before = (request.query_params.get("created_before") or "").strip()
        if created_before:
            parsed_before = parse_date(created_before)
            if parsed_before is not None:
                qs = qs.filter(created_at__date__lte=parsed_before)

        ordering = (request.query_params.get("ordering") or "-created_at").strip()
        if ordering not in _ALLOWED_CONCEPT_ORDERING:
            ordering = "-created_at"
        qs = qs.order_by(ordering, "id")

        paginator = ConceptPagination()
        page = paginator.paginate_queryset(qs, request, view=self)
        serializer = ConceptSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    def post(self, request):
        serializer = ConceptSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        concept = serializer.save()
        logger.info("[ADMIN:%s] Concept créé: code=%s nom=%r", request.user.email, concept.code, concept.nom)
        return Response(ConceptSerializer(concept).data, status=status.HTTP_201_CREATED)


class ConceptDetailView(APIView):
    """GET (auth) | PATCH / PUT / DELETE (admin) /api/learning/concepts/<pk>/."""

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.IsAuthenticated()]
        return [permissions.IsAdminUser()]

    def _get_object(self, pk):
        qs = Concept.objects.annotate(
            question_count=Count("question_links", distinct=True),
            observation_count=Count("learning_observations", distinct=True),
        )
        return get_object_or_404(qs, pk=pk)

    def get(self, request, pk):
        concept = self._get_object(pk)
        return Response(ConceptSerializer(concept).data)

    def patch(self, request, pk):
        concept = self._get_object(pk)
        serializer = ConceptSerializer(concept, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        logger.info("[ADMIN:%s] Concept modifié (PATCH): code=%s id=%s", request.user.email, updated.code, updated.pk)
        return Response(ConceptSerializer(self._get_object(pk)).data)

    def put(self, request, pk):
        concept = self._get_object(pk)
        serializer = ConceptSerializer(concept, data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        logger.info("[ADMIN:%s] Concept modifié (PUT): code=%s id=%s", request.user.email, updated.code, updated.pk)
        return Response(ConceptSerializer(self._get_object(pk)).data)

    def delete(self, request, pk):
        concept = self._get_object(pk)
        q_count = concept.question_links.count()
        obs_count = concept.learning_observations.count()
        force = (request.query_params.get("force") or "").strip().lower() in ("1", "true", "yes")
        if (q_count > 0 or obs_count > 0) and not force:
            return Response(
                {
                    "detail": (
                        f"Suppression bloquée : ce concept est lié à {q_count} question(s) "
                        f"et {obs_count} observation(s) historique(s). Modifiez ses alias ou son nom "
                        "plutôt que de supprimer l'historique."
                    ),
                    "question_count": q_count,
                    "observation_count": obs_count,
                },
                status=status.HTTP_409_CONFLICT,
            )
        code = concept.code
        if force:
            concept.learning_observations.all().delete()
            concept.question_links.all().delete()
        concept.delete()
        logger.info("[ADMIN:%s] Concept supprimé (force=%s): code=%s id=%s", request.user.email, force, code, pk)
        return Response(status=status.HTTP_204_NO_CONTENT)


class ConceptProposalListView(APIView):
    """GET /api/learning/proposals/ : modération des propositions (admin)."""
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        qs = ConceptProposal.objects.select_related("question", "resolved_concept").order_by("-created_at")
        status_param = (request.query_params.get("status") or "").strip().lower()
        if status_param in (
            ConceptProposal.Status.PENDING,
            ConceptProposal.Status.APPROVED,
            ConceptProposal.Status.REJECTED,
        ):
            qs = qs.filter(status=status_param)
        reason_param = (request.query_params.get("reason_type") or "").strip().lower()
        if reason_param in (
            ConceptProposal.ReasonType.UNKNOWN,
            ConceptProposal.ReasonType.AMBIGUOUS,
        ):
            qs = qs.filter(reason_type=reason_param)

        proposals = list(qs)
        all_codes = {code for p in proposals for code in (p.ambiguous_candidates or [])}
        concept_map = {c.code: c for c in Concept.objects.filter(code__in=all_codes)} if all_codes else {}
        serializer = ConceptProposalSerializer(proposals, many=True, context={"concept_map": concept_map})
        return Response({"proposals": serializer.data})


class ConceptProposalApproveExistingView(APIView):
    """POST /api/learning/proposals/<pk>/approve-existing/ (admin)."""
    permission_classes = [permissions.IsAdminUser]

    def post(self, request, pk):
        proposal = get_object_or_404(ConceptProposal, pk=pk)
        serializer = ProposalApproveExistingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        concept = get_object_or_404(Concept, pk=serializer.validated_data["concept_id"])
        try:
            link = approve_proposal_with_existing_concept(
                proposal,
                concept,
                mapping_confidence=serializer.validated_data["mapping_confidence"],
            )
        except DjangoValidationError as exc:
            return Response({"detail": exc.messages[0] if exc.messages else str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        proposal.refresh_from_db()
        logger.info(
            "[ADMIN:%s] Proposition #%s approuvée -> concept existant %s",
            request.user.email, proposal.pk, concept.code,
        )
        return Response({
            "proposal": ConceptProposalSerializer(proposal).data,
            "question_concept": QuestionConceptSerializer(link).data,
        })


class ConceptProposalCreateConceptView(APIView):
    """POST /api/learning/proposals/<pk>/create-concept/ (admin)."""
    permission_classes = [permissions.IsAdminUser]

    def post(self, request, pk):
        proposal = get_object_or_404(ConceptProposal, pk=pk)
        serializer = ProposalCreateConceptSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            link = approve_proposal_create_concept(
                proposal,
                code=serializer.validated_data.get("code") or None,
                nom=serializer.validated_data.get("nom") or None,
                description=serializer.validated_data.get("description") or "",
            )
        except DjangoValidationError as exc:
            return Response({"detail": exc.messages[0] if exc.messages else str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        proposal.refresh_from_db()
        logger.info(
            "[ADMIN:%s] Proposition #%s approuvée -> nouveau concept créé %s",
            request.user.email, proposal.pk, link.concept.code,
        )
        return Response({
            "proposal": ConceptProposalSerializer(proposal).data,
            "question_concept": QuestionConceptSerializer(link).data,
        }, status=status.HTTP_201_CREATED)


class ConceptProposalRejectView(APIView):
    """POST /api/learning/proposals/<pk>/reject/ (admin)."""
    permission_classes = [permissions.IsAdminUser]

    def post(self, request, pk):
        proposal = get_object_or_404(ConceptProposal, pk=pk)
        try:
            rejected = reject_proposal(proposal)
        except DjangoValidationError as exc:
            return Response({"detail": exc.messages[0] if exc.messages else str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        logger.info("[ADMIN:%s] Proposition #%s rejetée (%s)", request.user.email, rejected.pk, rejected.candidate_label)
        return Response({"proposal": ConceptProposalSerializer(rejected).data})


class QuestionConceptListCreateView(APIView):
    """GET / POST /api/learning/question-concepts/ : inspecteur des associations (admin)."""
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        qs = (
            QuestionConcept.objects
            .select_related("question", "question__activity", "concept")
            .order_by("-created_at", "-id")
        )
        q = (request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(
                Q(question__text__icontains=q)
                | Q(question__concept_label__icontains=q)
                | Q(concept__code__icontains=q)
                | Q(concept__nom__icontains=q)
            )
        confidence = (request.query_params.get("confidence") or "").strip().lower()
        if confidence in QuestionConcept.MappingConfidence.values:
            qs = qs.filter(mapping_confidence=confidence)
        source = (request.query_params.get("source") or "").strip().lower()
        if source in QuestionConcept.Source.values:
            qs = qs.filter(source=source)
        concept_code = (request.query_params.get("concept_code") or "").strip().lower()
        if concept_code:
            qs = qs.filter(concept__code=concept_code)

        return Response({"question_concepts": QuestionConceptSerializer(qs, many=True).data})

    def post(self, request):
        question_id = request.data.get("question_id")
        concept_id = request.data.get("concept_id")
        if not question_id or not concept_id:
            return Response(
                {"detail": "question_id et concept_id sont requis."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        question = get_object_or_404(Question, pk=question_id)
        concept = get_object_or_404(Concept, pk=concept_id)
        confidence = request.data.get("mapping_confidence") or QuestionConcept.MappingConfidence.HIGH
        if confidence not in QuestionConcept.MappingConfidence.values:
            return Response({"detail": "mapping_confidence invalide."}, status=status.HTTP_400_BAD_REQUEST)
        source = request.data.get("source") or QuestionConcept.Source.MANUAL
        if source not in QuestionConcept.Source.values:
            return Response({"detail": "source invalide."}, status=status.HTTP_400_BAD_REQUEST)

        link = link_question_to_concept(question, concept, mapping_confidence=confidence, source=source)
        return Response(QuestionConceptSerializer(link).data, status=status.HTTP_201_CREATED)


class QuestionConceptDetailView(APIView):
    """PATCH / DELETE /api/learning/question-concepts/<pk>/ (admin)."""
    permission_classes = [permissions.IsAdminUser]

    def patch(self, request, pk):
        link = get_object_or_404(
            QuestionConcept.objects.select_related("question", "question__activity", "concept"),
            pk=pk,
        )
        concept_id = request.data.get("concept_id")
        if concept_id is not None:
            link.concept = get_object_or_404(Concept, pk=concept_id)

        confidence = request.data.get("mapping_confidence")
        if confidence is not None:
            if confidence not in QuestionConcept.MappingConfidence.values:
                return Response({"detail": "mapping_confidence invalide."}, status=status.HTTP_400_BAD_REQUEST)
            link.mapping_confidence = confidence

        source = request.data.get("source")
        if source is not None:
            if source not in QuestionConcept.Source.values:
                return Response({"detail": "source invalide."}, status=status.HTTP_400_BAD_REQUEST)
            link.source = source
        elif concept_id is not None or confidence is not None:
            link.source = QuestionConcept.Source.MANUAL

        try:
            link.save()
        except IntegrityError:
            return Response(
                {"detail": "Cette question est déjà associée à ce concept."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        logger.info(
            "[ADMIN:%s] QuestionConcept #%s mis à jour: Q#%s -> %s (%s, %s)",
            request.user.email, link.pk, link.question_id, link.concept.code, link.mapping_confidence, link.source,
        )
        return Response(QuestionConceptSerializer(link).data)

    def delete(self, request, pk):
        link = get_object_or_404(QuestionConcept, pk=pk)
        link.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class LearningObservationListView(APIView):
    """GET /api/learning/observations/ : historique détaillé des observations de l'étudiant connecté."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        qs = (
            LearningObservation.objects
            .filter(student=request.user)
            .select_related("concept", "question", "question__activity")
            .order_by("-completed_at", "-id")
        )
        concept = (
            request.query_params.get("concept")
            or request.query_params.get("concept_code")
            or ""
        ).strip().lower()
        if concept:
            qs = qs.filter(concept__code=concept)

        attempt_id = (request.query_params.get("attempt_id") or "").strip()
        if attempt_id:
            try:
                import uuid as _uuid
                _uuid.UUID(attempt_id)
            except ValueError:
                return Response({"detail": "attempt_id invalide."}, status=status.HTTP_400_BAD_REQUEST)
            qs = qs.filter(attempt_id=attempt_id)

        document_id = (request.query_params.get("document_id") or "").strip()
        if document_id:
            qs = qs.filter(document_id=document_id)

        is_valid_param = (request.query_params.get("is_valid") or "").strip().lower()
        if is_valid_param in ("true", "1", "yes"):
            qs = qs.filter(is_valid=True)
        elif is_valid_param in ("false", "0", "no"):
            qs = qs.filter(is_valid=False)

        items = [serialize_observation(obs) for obs in qs]

        usable_param = (request.query_params.get("usable") or "").strip().lower()
        if usable_param in ("true", "1", "yes"):
            items = [item for item in items if item["used_in_mastery"]]
        elif usable_param in ("false", "0", "no"):
            items = [item for item in items if not item["used_in_mastery"]]

        return Response({"observations": items})


class AdminRejectedObservationListView(APIView):
    """GET /api/learning/admin/rejected-observations/ : signaux invalides ou exclus (admin)."""
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        qs = (
            LearningObservation.objects
            .filter(Q(is_valid=False) | Q(mapping_confidence=QuestionConcept.MappingConfidence.LOW))
            .select_related("concept", "question", "question__activity")
            .order_by("-completed_at", "-id")[:200]
        )
        return Response({
            "rejected_observations": [serialize_observation(obs, include_student=True) for obs in qs],
        })


_ALLOWED_QUIZ_ORDERING = frozenset({'-created_at', 'created_at', 'title', '-title'})


class AdminQuizMonitoringListView(APIView):
    """GET /api/learning/admin/quizzes/ : suivi admin des QCM et de la traçabilité B -> C."""
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        qs = (
            QuizActivity.objects
            .select_related('owner')
            .prefetch_related(
                'questions__concept_links',
                'questions__concept_proposals',
                'attempts',
            )
        )

        search = (request.query_params.get('search') or '').strip()
        if search:
            qs = qs.filter(
                Q(title__icontains=search)
                | Q(owner__email__icontains=search)
                | Q(owner__first_name__icontains=search)
                | Q(owner__last_name__icontains=search)
                | Q(course_key__icontains=search)
            )

        course_key = (request.query_params.get('course_key') or '').strip()
        if course_key:
            qs = qs.filter(course_key=course_key)

        status_filter = (request.query_params.get('status') or '').strip().lower()
        if status_filter in ('draft', 'published'):
            qs = qs.filter(status=status_filter)
        elif status_filter in ('in_progress', 'submitted', 'corrected'):
            qs = qs.filter(attempts__status=status_filter).distinct()

        ordering = (request.query_params.get('ordering') or '-created_at').strip()
        if ordering not in _ALLOWED_QUIZ_ORDERING:
            ordering = '-created_at'
        qs = qs.order_by(ordering)

        paginator = ConceptPagination()
        page = paginator.paginate_queryset(qs, request, view=self)

        results = []
        for activity in page:
            attempts = sorted(activity.attempts.all(), key=lambda a: (a.attempt_number, a.started_at), reverse=True)
            latest_attempt = attempts[0] if attempts else None
            effective_status = latest_attempt.status if latest_attempt else activity.status

            questions = list(activity.questions.all())
            problem_count = 0
            for q in questions:
                links = list(q.concept_links.all())
                proposals = list(q.concept_proposals.all())
                has_problem = (
                    not (q.concept_label or '').strip()
                    or len(links) == 0
                    or any(l.mapping_confidence == QuestionConcept.MappingConfidence.LOW for l in links)
                    or any(p.status == ConceptProposal.Status.PENDING for p in proposals)
                )
                if has_problem:
                    problem_count += 1

            score_val = float(latest_attempt.score) if (latest_attempt and latest_attempt.score is not None) else None
            max_val = float(latest_attempt.max_score) if (latest_attempt and latest_attempt.max_score is not None) else None
            score_pct = round(100.0 * score_val / max_val, 1) if (score_val is not None and max_val) else None

            owner = activity.owner
            full_name = f'{owner.first_name} {owner.last_name}'.strip() or owner.email
            results.append({
                'id': str(activity.id),
                'title': activity.title,
                'student': {
                    'id': owner.pk,
                    'email': owner.email,
                    'name': full_name,
                },
                'course_key': activity.course_key,
                'mode': activity.mode,
                'difficulty': activity.difficulty,
                'activity_status': activity.status,
                'status': effective_status,
                'created_at': activity.created_at.isoformat(),
                'submitted_at': latest_attempt.submitted_at.isoformat() if (latest_attempt and latest_attempt.submitted_at) else None,
                'score': score_val,
                'max_score': max_val,
                'score_percent': score_pct,
                'question_count': len(questions),
                'attempt_count': len(attempts),
                'latest_attempt_id': str(latest_attempt.id) if latest_attempt else None,
                'problem_count': problem_count,
            })

        return paginator.get_paginated_response(results)


class AdminQuizMonitoringDetailView(APIView):
    """GET /api/learning/admin/quizzes/<uuid:pk>/ : détail complet B -> C par question."""
    permission_classes = [permissions.IsAdminUser]

    def get(self, request, pk):
        activity = get_object_or_404(
            QuizActivity.objects.select_related('owner').prefetch_related(
                'questions__choices',
                'questions__concept_links__concept',
                'questions__concept_proposals',
                'attempts__answers__result',
            ),
            pk=pk,
        )
        attempts = sorted(activity.attempts.all(), key=lambda a: (a.attempt_number, a.started_at), reverse=True)
        latest_attempt = attempts[0] if attempts else None

        # Indexer les résultats de correction du dernier attempt par question_id
        answer_results_by_q = {}
        if latest_attempt is not None:
            for ans in latest_attempt.answers.all():
                try:
                    res = ans.result
                except Exception:
                    res = None
                if res is not None:
                    answer_results_by_q[ans.question_id] = {
                        'is_correct': res.is_correct,
                        'points_awarded': float(res.points_awarded),
                    }

        # Indexer les observations C par question_id
        obs_by_q = {}
        for obs in LearningObservation.objects.filter(activity_id=activity.id).select_related('concept'):
            obs_by_q.setdefault(obs.question_id, []).append({
                'id': obs.id,
                'attempt_id': str(obs.attempt_id),
                'concept_code': obs.concept.code,
                'is_correct': obs.is_correct,
                'is_valid': obs.is_valid,
                'mapping_confidence': obs.mapping_confidence,
            })

        questions_data = []
        for q in activity.questions.all():
            links = list(q.concept_links.all())
            proposals = list(q.concept_proposals.all())
            q_obs = obs_by_q.get(q.id, [])

            raw_label = q.concept_label or ''
            b_concept_id = normalize_concept_code(raw_label) if raw_label.strip() else None

            # État de résolution C
            if links:
                resolution_state = 'associated'
            elif any(p.reason_type == ConceptProposal.ReasonType.AMBIGUOUS and p.status == ConceptProposal.Status.PENDING for p in proposals):
                resolution_state = 'ambiguous'
            elif any(p.status == ConceptProposal.Status.PENDING for p in proposals):
                resolution_state = 'pending_proposal'
            elif proposals and all(p.status == ConceptProposal.Status.REJECTED for p in proposals):
                resolution_state = 'rejected'
            else:
                resolution_state = 'unlinked'

            problems = []
            if not raw_label.strip():
                problems.append('missing_concept_label')
            if not links:
                problems.append('unlinked')
            if any(l.mapping_confidence == QuestionConcept.MappingConfidence.LOW for l in links):
                problems.append('low_confidence')
            if any(p.status == ConceptProposal.Status.PENDING for p in proposals):
                problems.append('pending_proposal')
            if any(p.reason_type == ConceptProposal.ReasonType.AMBIGUOUS and p.status == ConceptProposal.Status.PENDING for p in proposals):
                problems.append('ambiguous_proposal')
            if any(not o['is_valid'] for o in q_obs):
                problems.append('invalid_observation')

            questions_data.append({
                'id': q.id,
                'position': q.position,
                'text': q.text,
                'question_type': q.question_type,
                'format': q.format,
                'difficulty': q.difficulty,
                'choices': [
                    {
                        'id': c.id,
                        'position': c.position,
                        'text': c.text,
                        'is_correct': c.is_correct,
                    }
                    for c in q.choices.all()
                ],
                'latest_attempt_result': answer_results_by_q.get(q.id),
                'b_data': {
                    'concept_label': raw_label,
                    'concept_id': b_concept_id,
                },
                'c_data': {
                    'resolution_state': resolution_state,
                    'associations': [
                        {
                            'id': l.id,
                            'concept_id': l.concept_id,
                            'concept_code': l.concept.code,
                            'concept_name': l.concept.nom,
                            'mapping_confidence': l.mapping_confidence,
                            'source': l.source,
                        }
                        for l in links
                    ],
                    'proposals': [
                        {
                            'id': p.id,
                            'candidate_label': p.candidate_label,
                            'normalized_code': p.normalized_code,
                            'reason_type': p.reason_type,
                            'status': p.status,
                            'ambiguous_candidates': p.ambiguous_candidates,
                        }
                        for p in proposals
                    ],
                    'observations': q_obs,
                },
                'problems': problems,
            })

        owner = activity.owner
        score_val = float(latest_attempt.score) if (latest_attempt and latest_attempt.score is not None) else None
        max_val = float(latest_attempt.max_score) if (latest_attempt and latest_attempt.max_score is not None) else None
        score_pct = round(100.0 * score_val / max_val, 1) if (score_val is not None and max_val) else None

        return Response({
            'id': str(activity.id),
            'title': activity.title,
            'student': {
                'id': owner.pk,
                'email': owner.email,
                'name': f'{owner.first_name} {owner.last_name}'.strip() or owner.email,
            },
            'course_key': activity.course_key,
            'mode': activity.mode,
            'difficulty': activity.difficulty,
            'status': latest_attempt.status if latest_attempt else activity.status,
            'created_at': activity.created_at.isoformat(),
            'submitted_at': latest_attempt.submitted_at.isoformat() if (latest_attempt and latest_attempt.submitted_at) else None,
            'score': score_val,
            'max_score': max_val,
            'score_percent': score_pct,
            'questions': questions_data,
        })
