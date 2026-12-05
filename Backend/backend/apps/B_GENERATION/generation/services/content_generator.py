"""GEN-02 : generer un resume ou une explication a partir du contexte (GEN-01)."""
from django.core.exceptions import ObjectDoesNotExist

from ..models import GeneratedContent, GenerationContext, GenerationRequest
from .context_builder import build_generation_context
from .llm_client import get_llm_client
from .prompts import PROMPT_VERSION, SYSTEM_PROMPT, build_user_prompt
from .runner import run_generation_attempts
from .validators import validate_text_generation

TEXT_KINDS = (GenerationRequest.Kind.SUMMARY, GenerationRequest.Kind.EXPLANATION)


def generate_text_content(request: GenerationRequest, llm=None) -> GenerationRequest:
    """Produit un resume/une explication valide pour la demande.

    - construit le contexte si besoin (GEN-01) ; si le contexte est insuffisant, le LLM n'est pas appele
    - au plus GENERATION_MAX_ATTEMPTS appels par execution (evite les regenerations infinies)
    - chaque appel est trace par un GenerationRun et un ValidationReport
    Met a jour et renvoie request.status.
    """
    if request.kind not in TEXT_KINDS:
        raise ValueError(f'GEN-02 ne gere que summary/explanation, pas {request.kind!r}')
    if request.status == GenerationRequest.Status.SUCCEEDED:
        return request

    try:
        context = request.context
    except ObjectDoesNotExist:
        context = build_generation_context(request)
    if context.retrieval_status != GenerationContext.RetrievalStatus.OK:
        return request  # statut deja positionne par GEN-01

    llm = llm or get_llm_client()

    def persist(data, run, passages):
        content = GeneratedContent.objects.create(
            request=request,
            run=run,
            content_type=request.kind,
            title=(data.get('title') or '').strip(),
            body=data['body'].strip(),
        )
        by_rank = {p.rank: p for p in passages}
        content.sources.set([by_rank[n] for n in sorted(set(data['used_sources']))])

    return run_generation_attempts(
        request,
        llm,
        context,
        SYSTEM_PROMPT,
        lambda previous_errors: build_user_prompt(
            request.kind, request.query, request.scope, context.context_text, previous_errors
        ),
        validate_text_generation,
        persist,
        PROMPT_VERSION,
    )
