from rest_framework import serializers

from apps.B_GENERATION.generation.learner_contracts import concept_id_for
from apps.B_GENERATION.generation.serializers import OptionalJSONField

# Vocabulaire du frontend (Athenia) -> vocabulaire de B
DIFFICULTY_ALIASES = {'foundational': 'easy', 'exam': 'medium', 'research': 'hard'}
DIFFICULTY_CHOICES = ['easy', 'medium', 'hard', *DIFFICULTY_ALIASES]
FRONT_DIFFICULTY = {v: k for k, v in DIFFICULTY_ALIASES.items()}  # easy -> foundational ...
TYPE_CHOICES = ['single', 'multiple', 'single-qcm', 'conceptual-derivation', 'multi-select']
FORMAT_IDS = ('single-qcm', 'conceptual-derivation', 'multi-select')


def option_label(index):
    """0 -> A, 1 -> B ... (lettre affichee par le frontend)."""
    return chr(ord('A') + index)


class QuizGenerateSerializer(serializers.Serializer):
    """Demande de QCM. Accepte le format de B (query, scope, num_questions, question_type)
    et celui du frontend (document_id, course_id, concept_ids, count, difficulty, types)."""

    query = serializers.CharField(
        max_length=2000, required=False, allow_blank=True,
        style={'base_template': 'textarea.html', 'rows': 3},
        help_text='Sujet ou question. Vide : "Revision du cours" (ou les concept_ids).',
    )
    scope = OptionalJSONField(required=False, default=dict, initial=dict)
    document_id = serializers.UUIDField(required=False, allow_null=True, help_text='Cours (document) concerne.')
    course_id = serializers.CharField(required=False, allow_blank=True, max_length=100)
    concept_ids = serializers.ListField(child=serializers.CharField(max_length=255), required=False)
    num_questions = serializers.IntegerField(min_value=1, max_value=20, required=False)
    count = serializers.IntegerField(min_value=1, max_value=20, required=False, help_text='Alias de num_questions.')
    difficulty = serializers.ChoiceField(
        choices=DIFFICULTY_CHOICES, required=False, allow_blank=True,
        help_text="easy|medium|hard (ou foundational|exam|research). Vide : choisie selon le niveau de l'etudiant.",
    )
    question_type = serializers.ChoiceField(choices=['single', 'multiple'], required=False)
    types = serializers.ListField(child=serializers.ChoiceField(choices=TYPE_CHOICES), required=False)
    # Perimetre choisi dans le Quiz Center (chapitre / pages) et metadonnees d'affichage
    chapter_id = serializers.CharField(required=False, allow_blank=True, max_length=100)
    chapter_label = serializers.CharField(required=False, allow_blank=True, max_length=255)
    page_start = serializers.IntegerField(required=False, min_value=1)
    page_end = serializers.IntegerField(required=False, min_value=1)
    course_code = serializers.CharField(required=False, allow_blank=True, max_length=50)
    document_title = serializers.CharField(required=False, allow_blank=True, max_length=255)
    title = serializers.CharField(required=False, allow_blank=True, max_length=255)
    mode = serializers.ChoiceField(
        choices=['auto', 'general'], default='auto',
        help_text="auto : adapte au profil ; general : ignore l'historique.",
    )

    def validate(self, attrs):
        scope = dict(attrs.get('scope') or {})
        if attrs.get('document_id'):
            ids = [str(i) for i in scope.get('document_ids', [])]
            if str(attrs['document_id']) not in ids:
                ids.append(str(attrs['document_id']))
            scope['document_ids'] = ids
        if attrs.get('course_id'):
            scope['course_id'] = attrs['course_id']

        for key in ('chapter_id', 'chapter_label', 'course_code', 'document_title', 'title'):
            if attrs.get(key):
                scope[key] = attrs[key]
        if attrs.get('page_start') or attrs.get('page_end'):
            if attrs.get('page_start') and attrs.get('page_end') and attrs['page_start'] > attrs['page_end']:
                raise serializers.ValidationError({'page_end': 'page_end doit etre >= page_start'})
            scope['page_range'] = {k: attrs[f'page_{k}'] for k in ('start', 'end') if attrs.get(f'page_{k}')}

        # Les 3 formats du frontend n'ont qu'UNE bonne reponse : la correction reste "single".
        # Seul question_type='multiple' (format B historique) donne plusieurs bonnes reponses.
        formats = [t for t in (attrs.get('types') or []) if t in FORMAT_IDS]
        question_type = attrs.get('question_type') or 'single'

        concepts = attrs.get('concept_ids') or []
        query = (attrs.get('query') or '').strip() or ', '.join(concepts) or 'Revision du cours'
        difficulty = attrs.get('difficulty') or None
        return {
            'query': query,
            'scope': scope,
            'num_questions': attrs.get('count') or attrs.get('num_questions') or 5,
            'difficulty': DIFFICULTY_ALIASES.get(difficulty, difficulty),
            'question_type': question_type,
            'formats': formats or ['single-qcm'],
            'mode': attrs['mode'],
        }


class QuizSubmitSerializer(serializers.Serializer):
    answers = serializers.JSONField(
        help_text='Liste de {"question_id": 1, "choice_ids": [3]} ou dictionnaire {"1": "3"}',
        initial=list,
    )
    duration_seconds = serializers.IntegerField(required=False, min_value=0, max_value=86400)
    flagged_question_ids = serializers.ListField(child=serializers.CharField(), required=False)


class QuizCheckSerializer(serializers.Serializer):
    """Verification immediate d'UNE question (option \"instant check\" du frontend)."""

    choice_id = serializers.CharField(required=False, allow_blank=True)
    choice_ids = serializers.ListField(child=serializers.CharField(), required=False)


def _source(question):
    passage = question.sources.order_by('rank').first()
    if not passage:
        return None
    return {'page': passage.page_start, 'section': passage.chapter}


def serialize_quiz(activity):
    """Quiz tel que l'etudiant le voit : AUCUNE bonne reponse ni explication.

    Les champs prompt/options/conceptId/source sont les noms attendus par le frontend ;
    text/choices/concept sont conserves.
    """
    questions = activity.questions.prefetch_related('choices', 'sources').order_by('position')
    scope = activity.scope or {}
    return {
        'id': str(activity.id),
        'title': activity.title,
        'difficulty': activity.difficulty,
        'difficulty_id': FRONT_DIFFICULTY.get(activity.difficulty, 'exam'),
        'time_limit_seconds': activity.time_limit_seconds,
        'timeLimitSeconds': activity.time_limit_seconds,
        'course_code': scope.get('course_code', ''),
        'document_title': scope.get('document_title', ''),
        'chapter_id': scope.get('chapter_id', 'all'),
        'chapter_label': scope.get('chapter_label', ''),
        'question_types': sorted({q.format for q in questions}),
        'mode': activity.mode,
        'course_key': activity.course_key,
        'document_id': activity.course_key,
        'status': activity.status,
        'created_at': activity.created_at.isoformat(),
        'questions': [
            {
                'id': q.id,
                'position': q.position,
                'text': q.text,
                'prompt': q.text,
                'type': q.question_type,
                'format': q.format,
                'questionType': q.format,
                'context': q.context,
                'concept': q.concept_label,
                'conceptId': concept_id_for(q.concept_label),
                'difficulty': q.difficulty,
                'source': _source(q),
                'choices': [{'id': c.id, 'position': c.position, 'text': c.text} for c in q.choices.all()],
                'options': [
                    {'id': str(c.id), 'label': option_label(i), 'text': c.text}
                    for i, c in enumerate(q.choices.all())
                ],
            }
            for q in questions
        ],
    }


def serialize_generation(gen_request):
    """Resultat d'une demande de QCM : statut, mode utilise et quiz (sans reponses)."""
    context = getattr(gen_request, 'context', None)
    activity = getattr(gen_request, 'quiz_activity', None)
    snapshot = activity.profile_snapshot if activity else {}
    return {
        'request_id': str(gen_request.id),
        'status': gen_request.status,
        'retrieval_status': context.retrieval_status if context else None,
        'attempts': gen_request.runs.count(),
        'mode': activity.mode if activity else None,
        'profile_used': {
            'is_first_time': snapshot.get('is_first_time'),
            'overall_level': snapshot.get('overall_level'),
            'weak_concepts': [c['concept'] for c in snapshot.get('weak_concepts', [])],
        } if activity else None,
        'quiz': serialize_quiz(activity) if activity else None,
    }


def _attempt_summary(attempt):
    max_score = float(attempt.max_score or 0)
    score = float(attempt.score or 0)
    answers = list(attempt.answers.all())
    correct = sum(1 for a in answers if a.result.is_correct)
    unanswered = sum(1 for a in answers if not a.result.selected_choice_ids)
    return {
        'attempt_id': str(attempt.id),
        'activity_id': str(attempt.activity_id),
        'title': attempt.activity.title,
        'document_id': attempt.activity.course_key,
        'mode': attempt.activity.mode,
        'attempt_number': attempt.attempt_number,
        'completed_at': attempt.submitted_at.isoformat() if attempt.submitted_at else None,
        'score': round(100 * score / max_score, 1) if max_score else 0.0,
        'correct_count': correct,
        'incorrect_count': len(answers) - correct - unanswered,
        'unanswered_count': unanswered,
        'total_questions': len(answers),
        'duration_seconds': attempt.duration_seconds,
        'flagged_question_ids': attempt.flagged_question_ids,
        'time_limit_seconds': attempt.activity.time_limit_seconds,
    }


def serialize_history(attempts):
    """Historique des evaluations : une ligne par tentative corrigee."""
    return [_attempt_summary(a) for a in attempts]


def serialize_attempt(attempt):
    """Une tentative avec la correction detaillee de chaque question."""
    answers = attempt.answers.select_related('question', 'result').prefetch_related('question__choices', 'question__sources').order_by('question__position')
    return {
        **_attempt_summary(attempt),
        'results': [
            {
                'question_id': a.question_id,
                'prompt': a.question.text,
                'concept': a.result.concept_label,
                'concept_id': concept_id_for(a.result.concept_label),
                'is_correct': a.result.is_correct,
                'selected_choice_ids': a.result.selected_choice_ids,
                'correct_choice_ids': a.result.expected_choice_ids,
                'selected_id': str(a.result.selected_choice_ids[0]) if a.result.selected_choice_ids else None,
                'correct_id': str(a.result.expected_choice_ids[0]) if a.result.expected_choice_ids else None,
                'explanation': a.result.correction_explanation,
                'difficulty': a.result.difficulty,
                'format': a.question.format,
                'context': a.question.context,
                'source': _source(a.question),
                'options': [
                    {'id': c.id, 'label': option_label(i), 'text': c.text}
                    for i, c in enumerate(a.question.choices.all())
                ],
            }
            for a in answers
        ],
    }
