from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .contracts import Observation
from .models import Concept, ConceptProposal, LearningObservation, QuestionConcept
from .services.concepts import normalize_concept_code
from .services.mastery import is_usable, observation_weight


class ConceptSerializer(serializers.ModelSerializer):
    code = serializers.CharField(max_length=128)
    question_count = serializers.IntegerField(read_only=True, default=0)
    observation_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Concept
        fields = (
            'id',
            'code',
            'nom',
            'description',
            'aliases',
            'question_count',
            'observation_count',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'question_count', 'observation_count', 'created_at', 'updated_at')

    def validate_code(self, value: str) -> str:
        normalized = normalize_concept_code(value)
        if not normalized:
            raise serializers.ValidationError('Le code du concept ne peut pas être vide.')
        return normalized

    def validate_nom(self, value: str) -> str:
        cleaned = (value or '').strip()
        if not cleaned:
            raise serializers.ValidationError('Le nom du concept ne peut pas être vide.')
        return cleaned

    def validate_aliases(self, value):
        if value is None:
            return []
        if not isinstance(value, list):
            raise serializers.ValidationError('Les alias doivent être une liste de chaînes.')
        cleaned = []
        for item in value:
            if not isinstance(item, str):
                raise serializers.ValidationError('Chaque alias doit être une chaîne de caractères.')
            stripped = item.strip()
            if stripped and stripped not in cleaned:
                cleaned.append(stripped)
        return cleaned

    def validate(self, attrs):
        instance = self.instance
        code = attrs.get('code', instance.code if instance else None)
        if code:
            qs = Concept.objects.filter(code=code)
            if instance is not None:
                qs = qs.exclude(pk=instance.pk)
            if qs.exists():
                raise serializers.ValidationError({'code': f'Un concept avec le code "{code}" existe déjà.'})
        return attrs


class ConceptSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Concept
        fields = ('id', 'code', 'nom')


class ConceptProposalSerializer(serializers.ModelSerializer):
    question = serializers.SerializerMethodField()
    resolved_concept = ConceptSummarySerializer(read_only=True)
    candidate_concepts = serializers.SerializerMethodField()

    class Meta:
        model = ConceptProposal
        fields = (
            'id',
            'candidate_label',
            'normalized_code',
            'reason_type',
            'status',
            'ambiguous_candidates',
            'candidate_concepts',
            'question',
            'resolved_concept',
            'created_at',
            'updated_at',
        )

    def get_question(self, obj: ConceptProposal) -> dict:
        q = obj.question
        return {
            'id': q.id,
            'text': q.text,
            'concept_label': q.concept_label,
            'activity_id': str(q.activity_id),
        }

    def get_candidate_concepts(self, obj: ConceptProposal) -> list:
        codes = obj.ambiguous_candidates or []
        if not codes:
            return []
        concept_map = self.context.get('concept_map')
        if concept_map is None:
            concepts = Concept.objects.filter(code__in=codes)
            concept_map = {c.code: c for c in concepts}
        return [
            {'id': concept_map[c].id, 'code': concept_map[c].code, 'nom': concept_map[c].nom}
            for c in codes
            if c in concept_map
        ]


class ProposalApproveExistingSerializer(serializers.Serializer):
    concept_id = serializers.IntegerField()
    mapping_confidence = serializers.ChoiceField(
        choices=QuestionConcept.MappingConfidence.choices,
        default=QuestionConcept.MappingConfidence.HIGH,
    )


class ProposalCreateConceptSerializer(serializers.Serializer):
    code = serializers.CharField(required=False, allow_blank=True, max_length=128)
    nom = serializers.CharField(required=False, allow_blank=True, max_length=255)
    description = serializers.CharField(required=False, allow_blank=True, default='')


class QuestionConceptSerializer(serializers.ModelSerializer):
    question = serializers.SerializerMethodField()
    concept = ConceptSummarySerializer(read_only=True)
    concept_id = serializers.PrimaryKeyRelatedField(
        queryset=Concept.objects.all(),
        source='concept',
        write_only=True,
        required=False,
    )
    question_id = serializers.IntegerField(write_only=True, required=False)

    class Meta:
        model = QuestionConcept
        fields = (
            'id',
            'question',
            'question_id',
            'concept',
            'concept_id',
            'source',
            'mapping_confidence',
            'created_at',
        )
        read_only_fields = ('id', 'created_at')

    def get_question(self, obj: QuestionConcept) -> dict:
        q = obj.question
        return {
            'id': q.id,
            'text': q.text,
            'concept_label': q.concept_label,
            'activity_id': str(q.activity_id),
            'activity_title': getattr(q.activity, 'title', ''),
        }


def serialize_observation(obs: LearningObservation, include_student: bool = False) -> dict:
    """Sérialise une LearningObservation avec son statut d'exploitabilité C2."""
    c2_obs = Observation(
        concept_code=obs.concept.code,
        is_correct=obs.is_correct,
        is_valid=obs.is_valid,
        mapping_confidence=obs.mapping_confidence,
    )
    usable = is_usable(c2_obs)
    weight = observation_weight(c2_obs)

    exclusion_reason = None
    if not usable:
        if not obs.is_valid:
            exclusion_reason = 'invalid_observation'
        elif obs.mapping_confidence == QuestionConcept.MappingConfidence.LOW:
            exclusion_reason = 'low_mapping_confidence'
        else:
            exclusion_reason = 'excluded'

    activity = getattr(obs.question, 'activity', None)
    data = {
        'id': obs.id,
        'completed_at': obs.completed_at.isoformat(),
        'document_id': obs.document_id,
        'activity_id': str(obs.activity_id),
        'activity_title': getattr(activity, 'title', '') if activity else '',
        'attempt_id': str(obs.attempt_id),
        'question_id': obs.question_id,
        'question_text': obs.question.text,
        'concept_code': obs.concept.code,
        'concept_name': obs.concept.nom,
        'is_correct': obs.is_correct,
        'points_obtained': float(obs.points_obtained),
        'points_max': float(obs.points_max),
        'is_valid': obs.is_valid,
        'mapping_confidence': obs.mapping_confidence,
        'used_in_mastery': usable,
        'mastery_weight': weight,
        'exclusion_reason': exclusion_reason,
    }
    if include_student:
        data['student_id'] = obs.student_id
        data['source_system'] = 'C'
    return data
