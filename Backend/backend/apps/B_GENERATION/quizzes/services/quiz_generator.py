"""GEN-03 : generer un QCM, general (1re fois) ou cible sur les faiblesses (selon le profil)."""
import logging
import random
from dataclasses import asdict
from turtle import mode
from urllib import request

from django.core.exceptions import ObjectDoesNotExist
from django.db import transaction

from apps.B_GENERATION.generation.learner_contracts import LearnerProfile, course_key_for
from apps.B_GENERATION.generation.models import GenerationContext, GenerationRequest
from apps.B_GENERATION.generation.services.context_builder import build_generation_context
from apps.B_GENERATION.generation.services.llm_client import get_llm_client
from apps.B_GENERATION.generation.services.profile import get_profile_provider, get_profile_sink
from apps.B_GENERATION.generation.services.prompts import (
    LEVEL_TO_DIFFICULTY,
    QUIZ_PROMPT_VERSION,
    QUIZ_SYSTEM_PROMPT,
    build_quiz_user_prompt,
)
from apps.B_GENERATION.generation.services.runner import run_generation_attempts
from apps.B_GENERATION.generation.services.validators import validate_quiz_generation

from ..models import Choice, Question, QuizActivity

DIFFICULTIES = ('easy', 'medium', 'hard')
QUESTION_TYPES = ('single', 'multiple')
FORMATS = ('single-qcm', 'conceptual-derivation', 'multi-select')
# Secondes par question selon la difficulte (identique a DIFFICULTY_META du frontend)
SECONDS_PER_QUESTION = {'easy': 75, 'medium': 90, 'hard': 115}
MODES = ('auto', 'general')
MAX_QUESTIONS = 20

logger = logging.getLogger(__name__)


def _associate_learner_concepts(question):
    """Associe la question au catalogue de concepts du System C1 via l'interface CLearnerSink."""
    sink = get_profile_sink()
    mapper = getattr(sink, 'map_question_concepts', None)
    if mapper is None:
        return
    try:
        mapper(question)
    except Exception:
        logger.exception('Impossible d\'associer les concepts pour la question %s', question.pk)


def normalize_params(raw):
    """Valeurs par defaut et bornes des parametres du QCM."""
    raw = raw or {}
    try:
        n = int(raw.get('num_questions') or 5)
    except (TypeError, ValueError):
        n = 5
    qtype = raw.get('question_type') or 'single'
    difficulty = raw.get('difficulty') or None
    mode = raw.get('mode') or 'auto'
    formats = [f for f in (raw.get('formats') or []) if f in FORMATS]
    return {
        'num_questions': max(1, min(n, MAX_QUESTIONS)),
        'question_type': qtype if qtype in QUESTION_TYPES else 'single',
        'difficulty': difficulty if difficulty in DIFFICULTIES else None,
        'mode': mode if mode in MODES else 'auto',
        'formats': formats or ['single-qcm'],
    }


def generate_quiz(request: GenerationRequest, llm=None, profile_provider=None, retriever=None):
    """Genere un QuizActivity pour la demande.

    - 1re fois sur ce cours (ou mode "general") : QCM equilibre sur tout le cours
    - sinon : le profil (niveau, notions faibles, erreurs) oriente la recherche de passages,
      les questions et la difficulte
    Au plus GENERATION_MAX_ATTEMPTS appels au LLM ; chaque QCM est valide (GEN-04) avant d'etre enregistre.
    """
    if request.kind != GenerationRequest.Kind.QUIZ:
        raise ValueError(f'generate_quiz ne gere que kind=quiz, pas {request.kind!r}')
    if request.status == GenerationRequest.Status.SUCCEEDED:
        return request

    params = normalize_params(request.params)
    course_key = course_key_for(request.scope)

    if params['mode'] == 'general':
        profile = LearnerProfile(course_key=course_key, is_first_time=True)
    else:
        provider = profile_provider or get_profile_provider()
        profile = provider.get_profile(request.owner, course_key)
    mode = QuizActivity.Mode.INITIAL if profile.is_first_time else QuizActivity.Mode.ADAPTIVE

    weak_labels = [c.concept for c in profile.weak_concepts]
    queries = [request.query]
    if mode == QuizActivity.Mode.ADAPTIVE and weak_labels:
        queries.append(', '.join(weak_labels))  # 2e recherche ciblee sur les notions a revoir
    try:
        existing_context = request.context
    except ObjectDoesNotExist:
        existing_context = None

    if mode == QuizActivity.Mode.ADAPTIVE and weak_labels:
        context = build_generation_context(
        request,
        retriever,
        queries=queries
    )
    elif existing_context is not None:
        context = existing_context
    else:
        context = build_generation_context(
        request,
        retriever,
        queries=queries
    )
    if context.retrieval_status != GenerationContext.RetrievalStatus.OK:
        return request

    difficulty = params['difficulty'] or LEVEL_TO_DIFFICULTY.get(profile.overall_level, 'medium')
    prompt_params = {**params, 'difficulty': difficulty}
    llm = llm or get_llm_client()

    def persist(data, run, passages):
        by_rank = {p.rank: p for p in passages}
        rng = random.Random()
        with transaction.atomic():
            activity = QuizActivity.objects.create(
                owner=request.owner,
                generation_request=request,
                title=(data.get('title') or request.query or 'QCM')[:255],
                difficulty=difficulty,
                scope=request.scope,
                course_key=course_key,
                mode=mode,
                profile_snapshot=asdict(profile),
                time_limit_seconds=len(data['questions']) * SECONDS_PER_QUESTION[difficulty],
                status=QuizActivity.Status.PUBLISHED,
            )
            for position, q in enumerate(data['questions'], start=1):
                question = Question.objects.create(
                    activity=activity,
                    position=position,
                    text=q['text'].strip(),
                    question_type=params['question_type'],
                    format=q.get('format') if q.get('format') in params['formats'] else params['formats'][0],
                    context=(q.get('context') or '').strip(),
                    explanation=q['explanation'].strip(),
                    concept_label=q['concept'].strip(),
                    difficulty=(q.get('difficulty') if q.get('difficulty') in DIFFICULTIES else difficulty),
                )
                choices = list(q['choices'])
                rng.shuffle(choices)  # evite que la bonne reponse soit toujours la premiere
                Choice.objects.bulk_create(
                    Choice(question=question, position=i, text=c['text'].strip(), is_correct=c['is_correct'])
                    for i, c in enumerate(choices, start=1)
                )
                question.sources.set([by_rank[n] for n in sorted(set(q['used_sources']))])
                _associate_learner_concepts(question)

    return run_generation_attempts(
        request,
        llm,
        context,
        QUIZ_SYSTEM_PROMPT,
        lambda previous_errors: build_quiz_user_prompt(
            request.query, request.scope, prompt_params, mode, profile, context.context_text, previous_errors
        ),
        lambda data, n: validate_quiz_generation(
            data, n, params['num_questions'], params['question_type'], params['formats']
        ),
        persist,
        QUIZ_PROMPT_VERSION,
    )
