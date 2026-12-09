"""System B - quizzes : activites, questions, choix, tentatives, reponses, resultats."""
import uuid

from django.conf import settings
from django.db import models


class QuizActivity(models.Model):
    """Quiz propose a l'etudiant (cree a partir d'une generation validee)."""

    class Status(models.TextChoices):
        DRAFT = 'draft', 'Draft'
        PUBLISHED = 'published', 'Published'

    class Mode(models.TextChoices):
        INITIAL = 'initial', 'Initial (premiere fois sur ce cours)'
        ADAPTIVE = 'adaptive', 'Adaptive (selon l\'historique)'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='quiz_activities',
    )
    generation_request = models.OneToOneField(
        'generation.GenerationRequest',
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='quiz_activity',
    )
    title = models.CharField(max_length=255)
    difficulty = models.CharField(max_length=20, blank=True)
    scope = models.JSONField(default=dict, blank=True)
    # Identifiant du cours (ids de documents du perimetre, ou 'default') : cle de l'historique
    course_key = models.CharField(max_length=255, default='default', db_index=True)
    mode = models.CharField(max_length=10, choices=Mode.choices, default=Mode.INITIAL)
    # Profil de l'etudiant tel que B l'a vu au moment de la generation (tracabilite)
    profile_snapshot = models.JSONField(default=dict, blank=True)
    # Duree limite proposee au frontend (secondes) ; 0 = pas de limite
    time_limit_seconds = models.PositiveIntegerField(default=0)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name_plural = 'quiz activities'

    def __str__(self):
        return f'{self.title} ({self.status})'


class Question(models.Model):
    class QuestionType(models.TextChoices):
        SINGLE = 'single', 'Single choice'
        MULTIPLE = 'multiple', 'Multiple choice'

    class Format(models.TextChoices):
        # Formats du frontend (Quiz Center). Ils ne changent pas la correction (question_type).
        SINGLE_QCM = 'single-qcm', 'Single-choice QCM'
        DERIVATION = 'conceptual-derivation', 'Conceptual + Derivation'
        MULTI_SELECT = 'multi-select', 'Multiple-select (propositions I, II, III)'

    activity = models.ForeignKey(
        QuizActivity, on_delete=models.CASCADE, related_name='questions'
    )
    position = models.PositiveIntegerField()
    text = models.TextField()
    question_type = models.CharField(max_length=10, choices=QuestionType.choices)
    format = models.CharField(max_length=30, choices=Format.choices, default=Format.SINGLE_QCM)
    # Enonce complementaire : formules/etapes (derivation) ou propositions I, II, III (multi-select)
    context = models.TextField(blank=True)
    explanation = models.TextField(blank=True)
    # Concept pedagogique candidat (le vrai modele Concept appartient au System C)
    concept_label = models.CharField(max_length=255, blank=True)
    difficulty = models.CharField(max_length=20, blank=True)
    sources = models.ManyToManyField(
        'generation.ContextPassage', related_name='questions', blank=True
    )

    class Meta:
        ordering = ['activity', 'position']
        constraints = [
            models.UniqueConstraint(
                fields=['activity', 'position'], name='uniq_question_position'
            )
        ]

    def __str__(self):
        return f'Q{self.position}: {self.text[:60]}'


class Choice(models.Model):
    question = models.ForeignKey(
        Question, on_delete=models.CASCADE, related_name='choices'
    )
    position = models.PositiveIntegerField()
    text = models.TextField()
    # La reponse attendue = ensemble des choix avec is_correct=True.
    # Ne jamais l'exposer dans l'API avant la soumission.
    is_correct = models.BooleanField(default=False)

    class Meta:
        ordering = ['question', 'position']
        constraints = [
            models.UniqueConstraint(
                fields=['question', 'position'], name='uniq_choice_position'
            )
        ]

    def __str__(self):
        return f'{self.position}. {self.text[:60]}'


class QuizAttempt(models.Model):
    class Status(models.TextChoices):
        IN_PROGRESS = 'in_progress', 'In progress'
        SUBMITTED = 'submitted', 'Submitted'
        CORRECTED = 'corrected', 'Corrected'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    activity = models.ForeignKey(
        QuizActivity, on_delete=models.CASCADE, related_name='attempts'
    )
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='quiz_attempts',
    )
    attempt_number = models.PositiveIntegerField(default=1)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.IN_PROGRESS
    )
    started_at = models.DateTimeField(auto_now_add=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    score = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    max_score = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    # Envoyes par le frontend a la soumission
    duration_seconds = models.PositiveIntegerField(null=True, blank=True)
    flagged_question_ids = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ['-started_at']
        constraints = [
            models.UniqueConstraint(
                fields=['activity', 'owner', 'attempt_number'],
                name='uniq_attempt_number',
            )
        ]

    def __str__(self):
        return f'Attempt {self.attempt_number} of {self.activity_id} ({self.status})'


class AttemptAnswer(models.Model):
    """Reponse de l'etudiant a une question, dans une tentative."""

    attempt = models.ForeignKey(
        QuizAttempt, on_delete=models.CASCADE, related_name='answers'
    )
    question = models.ForeignKey(
        Question, on_delete=models.CASCADE, related_name='answers'
    )
    selected_choices = models.ManyToManyField(Choice, related_name='selected_in')
    answered_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['attempt', 'question'], name='uniq_answer_per_question'
            )
        ]

    def __str__(self):
        return f'Answer to Q{self.question_id} in {self.attempt_id}'


class AnswerResult(models.Model):
    """Resultat de la correction d'une reponse (lu plus tard par le System C)."""

    answer = models.OneToOneField(
        AttemptAnswer, on_delete=models.CASCADE, related_name='result'
    )
    is_correct = models.BooleanField()
    points_awarded = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    # Snapshots pour que l'historique reste valable si le quiz est modifie
    expected_choice_ids = models.JSONField(default=list, blank=True)
    correction_explanation = models.TextField(blank=True)
    concept_label = models.CharField(max_length=255, blank=True)
    difficulty = models.CharField(max_length=20, blank=True)
    selected_choice_ids = models.JSONField(default=list, blank=True)
    # References des passages de cours qui fondent la question (pour cibler les revisions)
    source_refs = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'Result of answer {self.answer_id}: {"correct" if self.is_correct else "wrong"}'
