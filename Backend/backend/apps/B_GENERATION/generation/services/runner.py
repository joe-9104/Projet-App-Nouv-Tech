"""Boucle commune de generation : appel LLM, validation, nouvelles tentatives, trace.

Utilisee par les resumes/explications (GEN-02) et par les QCM (GEN-03/GEN-04).
"""
import logging

from django.conf import settings
from django.db.models import Max

from ..models import GenerationRequest, GenerationRun, ValidationReport
from .llm_client import LLMError
from .validators import parse_llm_json

logger = logging.getLogger(__name__)


def run_generation_attempts(request, llm, context, system_prompt, make_user_prompt,
                            validate, persist, prompt_version):
    """Fait au plus GENERATION_MAX_ATTEMPTS appels au LLM pour obtenir une sortie valide.

    make_user_prompt(previous_errors) -> str
    validate(data, passage_count)     -> liste d'erreurs (vide si valide)
    persist(data, run, passages)      -> enregistre le resultat valide
    Met a jour et renvoie request.status.
    """
    max_attempts = getattr(settings, 'GENERATION_MAX_ATTEMPTS', 2)
    passages = list(context.passages.order_by('rank'))
    first = (request.runs.aggregate(m=Max('attempt_number'))['m'] or 0) + 1

    request.status = GenerationRequest.Status.GENERATING
    request.save(update_fields=['status', 'updated_at'])

    previous_errors = None
    for attempt in range(first, first + max_attempts):
        run = GenerationRun.objects.create(
            request=request,
            attempt_number=attempt,
            model_name=getattr(llm, 'model_name', ''),
            prompt_version=prompt_version,
            status=GenerationRun.Status.ERROR,
        )
        try:
            response = llm.generate(system_prompt, make_user_prompt(previous_errors))
        except LLMError as exc:
            logger.warning('Appel LLM en echec (tentative %s): %s', attempt, exc)
            run.error_message = str(exc)
            run.save(update_fields=['error_message'])
            previous_errors = None
            continue

        run.raw_output = response.text
        data = parse_llm_json(response.text)
        errors = validate(data, len(passages))
        ValidationReport.objects.create(run=run, is_valid=not errors, errors=errors)

        if errors:
            run.status = GenerationRun.Status.INVALID
            run.save(update_fields=['raw_output', 'status'])
            previous_errors = errors
            continue

        run.status = GenerationRun.Status.SUCCESS
        run.save(update_fields=['raw_output', 'status'])

        if data.get('insufficient_context') is True:
            request.status = GenerationRequest.Status.INSUFFICIENT_CONTEXT
            request.save(update_fields=['status', 'updated_at'])
            return request

        persist(data, run, passages)
        request.status = GenerationRequest.Status.SUCCEEDED
        request.save(update_fields=['status', 'updated_at'])
        return request

    request.status = GenerationRequest.Status.FAILED
    request.save(update_fields=['status', 'updated_at'])
    return request
