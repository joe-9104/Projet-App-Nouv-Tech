# Propriétaire : C1 (LEARN-01, LEARN-02).
# À définir ici : Concept, association question-concept, LearningObservation.
# Seul C1 crée les migrations de cette app.
from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models


class Concept(models.Model):
    """Catalogue des concepts pédagogiques évalués par les questions."""

    code = models.SlugField(
        max_length=128,
        unique=True,
        help_text="Identifiant logique unique du concept (ex. 'bfs', 'parcours-en-largeur').",
    )
    nom = models.CharField(
        max_length=255,
        help_text="Nom lisible du concept (ex. 'Parcours en largeur').",
    )
    description = models.TextField(
        blank=True,
        default='',
        help_text='Description détaillée facultative du concept.',
    )
    aliases = models.JSONField(
        default=list,
        blank=True,
        help_text='Variantes ou synonymes connus facilitant la résolution des propositions LLM.',
    )
    questions = models.ManyToManyField(
        'quizzes.Question',
        through='QuestionConcept',
        related_name='concepts',
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['code']

    def clean(self):
        if self.code:
            self.code = self.code.strip().lower()
        if self.nom:
            self.nom = self.nom.strip()
        if not self.code:
            raise ValidationError({'code': 'Le code du concept ne peut pas être vide.'})
        if not self.nom:
            raise ValidationError({'nom': 'Le nom du concept ne peut pas être vide.'})

    def __str__(self):
        return f'{self.nom} ({self.code})'


class QuestionConcept(models.Model):
    """Association explicite entre une question (Système B) et un concept (Système C1)."""

    class MappingConfidence(models.TextChoices):
        HIGH = 'high', 'High'
        MEDIUM = 'medium', 'Medium'
        LOW = 'low', 'Low'

    class Source(models.TextChoices):
        MANUAL = 'manual', 'Manual'
        LLM = 'llm', 'LLM'

    question = models.ForeignKey(
        'quizzes.Question',
        on_delete=models.CASCADE,
        related_name='concept_links',
    )
    concept = models.ForeignKey(
        Concept,
        on_delete=models.CASCADE,
        related_name='question_links',
    )
    mapping_confidence = models.CharField(
        max_length=10,
        choices=MappingConfidence.choices,
        default=MappingConfidence.LOW,
    )
    source = models.CharField(
        max_length=10,
        choices=Source.choices,
        default=Source.MANUAL,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['question_id', 'concept__code']
        constraints = [
            models.UniqueConstraint(
                fields=['question', 'concept'],
                name='uniq_question_concept',
            )
        ]

    def __str__(self):
        return f'Q{self.question_id} -> {self.concept.code} ({self.mapping_confidence}, {self.source})'


class ConceptProposal(models.Model):
    """Proposition de concept inconnue ou ambiguë à examiner par un administrateur."""

    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        APPROVED = 'approved', 'Approved'
        REJECTED = 'rejected', 'Rejected'

    class ReasonType(models.TextChoices):
        UNKNOWN = 'unknown', 'Unknown'
        AMBIGUOUS = 'ambiguous', 'Ambiguous'

    question = models.ForeignKey(
        'quizzes.Question',
        on_delete=models.CASCADE,
        related_name='concept_proposals',
    )
    candidate_label = models.CharField(max_length=255)
    normalized_code = models.SlugField(max_length=128, db_index=True)
    reason_type = models.CharField(
        max_length=20,
        choices=ReasonType.choices,
        default=ReasonType.UNKNOWN,
    )
    ambiguous_candidates = models.JSONField(default=list, blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    resolved_concept = models.ForeignKey(
        Concept,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='resolved_proposals',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['question', 'normalized_code'],
                name='uniq_concept_proposal_per_question',
            )
        ]

    def __str__(self):
        return f'Proposal {self.candidate_label!r} ({self.reason_type}, {self.status})'


class LearningObservation(models.Model):
    """Observation d'apprentissage enregistrée pour un étudiant, une question et un concept."""

    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='learning_observations',
    )
    question = models.ForeignKey(
        'quizzes.Question',
        on_delete=models.CASCADE,
        related_name='learning_observations',
    )
    concept = models.ForeignKey(
        Concept,
        on_delete=models.CASCADE,
        related_name='learning_observations',
    )
    activity_id = models.UUIDField(db_index=True)
    attempt_id = models.UUIDField(db_index=True)
    document_id = models.CharField(max_length=255, blank=True, default='', db_index=True)
    is_correct = models.BooleanField()
    points_obtained = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    points_max = models.DecimalField(max_digits=6, decimal_places=2, default=1)
    is_valid = models.BooleanField(default=True, db_index=True)
    mapping_confidence = models.CharField(
        max_length=10,
        choices=QuestionConcept.MappingConfidence.choices,
        default=QuestionConcept.MappingConfidence.LOW,
    )
    completed_at = models.DateTimeField(db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['completed_at', 'id']
        constraints = [
            models.UniqueConstraint(
                fields=['student', 'activity_id', 'attempt_id', 'question', 'concept'],
                name='uniq_learning_observation',
            )
        ]

    def __str__(self):
        return (
            f'Obs(student={self.student_id}, concept={self.concept.code}, '
            f'correct={self.is_correct}, valid={self.is_valid}, conf={self.mapping_confidence})'
        )

