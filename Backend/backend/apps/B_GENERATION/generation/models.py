"""System B - generation : demande, contexte RAG, runs LLM, validation, contenus generes."""
import uuid

from django.conf import settings
from django.db import models


class GenerationRequest(models.Model):
    """Demande de generation faite par un etudiant (resume, explication ou QCM)."""

    class Kind(models.TextChoices):
        SUMMARY = 'summary', 'Summary'
        EXPLANATION = 'explanation', 'Explanation'
        QUIZ = 'quiz', 'Quiz'

    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        GENERATING = 'generating', 'Generating'
        VALIDATING = 'validating', 'Validating'
        SUCCEEDED = 'succeeded', 'Succeeded'
        FAILED = 'failed', 'Failed'
        INSUFFICIENT_CONTEXT = 'insufficient_context', 'Insufficient context'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='generation_requests',
    )
    kind = models.CharField(max_length=20, choices=Kind.choices)
    query = models.TextField(blank=True)
    # Perimetre : {"document_ids": [...], "pages": [1, 5], "chapters": ["..."]}
    scope = models.JSONField(default=dict, blank=True)
    # Parametres : {"num_questions": 5, "difficulty": "medium", "question_type": "single"}
    params = models.JSONField(default=dict, blank=True)
    status = models.CharField(
        max_length=30, choices=Status.choices, default=Status.PENDING
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['owner', '-created_at'])]

    def __str__(self):
        return f'{self.kind} ({self.status}) - {self.id}'


class GenerationContext(models.Model):
    """Contexte construit a partir de la reponse du System A (GEN-01)."""

    class RetrievalStatus(models.TextChoices):
        OK = 'ok', 'OK'
        INSUFFICIENT = 'insufficient', 'Insufficient'
        EMPTY = 'empty', 'Empty'
        ERROR = 'error', 'Error'

    request = models.OneToOneField(
        GenerationRequest, on_delete=models.CASCADE, related_name='context'
    )
    retrieval_status = models.CharField(max_length=20, choices=RetrievalStatus.choices)
    context_text = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'Context of {self.request_id} ({self.retrieval_status})'


class ContextPassage(models.Model):
    """Snapshot d'un passage retourne par A. Sert de table de sources."""

    context = models.ForeignKey(
        GenerationContext, on_delete=models.CASCADE, related_name='passages'
    )
    rank = models.PositiveIntegerField()
    passage_ref = models.CharField(max_length=255)
    document = models.ForeignKey(
        'documents.Document',
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='+',
    )
    page_start = models.PositiveIntegerField(null=True, blank=True)
    page_end = models.PositiveIntegerField(null=True, blank=True)
    chapter = models.CharField(max_length=255, blank=True)
    text = models.TextField()
    score = models.FloatField(null=True, blank=True)
    figure_refs = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ['context', 'rank']
        constraints = [
            models.UniqueConstraint(
                fields=['context', 'rank'], name='uniq_passage_rank_per_context'
            )
        ]

    def __str__(self):
        return f'[{self.rank}] {self.passage_ref}'


class GenerationRun(models.Model):
    """Une tentative d'appel au LLM pour une demande."""

    class Status(models.TextChoices):
        SUCCESS = 'success', 'Success'
        INVALID = 'invalid', 'Invalid output'
        ERROR = 'error', 'Error'

    request = models.ForeignKey(
        GenerationRequest, on_delete=models.CASCADE, related_name='runs'
    )
    attempt_number = models.PositiveSmallIntegerField()
    model_name = models.CharField(max_length=100, blank=True)
    prompt_version = models.CharField(max_length=50, blank=True)
    raw_output = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices)
    error_message = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['request', 'attempt_number']
        constraints = [
            models.UniqueConstraint(
                fields=['request', 'attempt_number'],
                name='uniq_run_attempt_per_request',
            )
        ]

    def __str__(self):
        return f'Run {self.attempt_number} of {self.request_id} ({self.status})'


class ValidationReport(models.Model):
    """Resultat de validation d'un run (GEN-04)."""

    run = models.OneToOneField(
        GenerationRun, on_delete=models.CASCADE, related_name='validation'
    )
    is_valid = models.BooleanField()
    # Liste de {"code": "...", "message": "...", "path": "questions[2].choices"}
    errors = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'Validation of run {self.run_id}: {"valid" if self.is_valid else "invalid"}'


class GeneratedContent(models.Model):
    """Resume ou explication valide (GEN-02)."""

    class ContentType(models.TextChoices):
        SUMMARY = 'summary', 'Summary'
        EXPLANATION = 'explanation', 'Explanation'

    request = models.ForeignKey(
        GenerationRequest, on_delete=models.CASCADE, related_name='contents'
    )
    run = models.ForeignKey(
        GenerationRun, on_delete=models.CASCADE, related_name='contents'
    )
    content_type = models.CharField(max_length=20, choices=ContentType.choices)
    title = models.CharField(max_length=255, blank=True)
    body = models.TextField()
    sources = models.ManyToManyField(
        ContextPassage, related_name='generated_contents', blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'{self.content_type}: {self.title or self.id}'
