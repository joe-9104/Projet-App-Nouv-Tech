"""GEN-01 : construire le contexte de generation a partir des passages de A."""
import os
import uuid

from django.conf import settings
from django.db import transaction

from apps.A_RAG.documents.models import Document

from ..contracts import RetrievalResult
from ..models import ContextPassage, GenerationContext, GenerationRequest
from .retrievers import get_retriever

RS = GenerationContext.RetrievalStatus


def _setting(name, default):
    """settings.py d'abord, puis variable d'environnement (ex. dans .env.b), sinon la valeur par defaut."""
    value = getattr(settings, name, None)
    if value is None:
        value = os.environ.get(name)
    try:
        return int(value) if value is not None else default
    except (TypeError, ValueError):
        return default


def _existing_document_ids(passages):
    """Ne garde que les identifiants de documents valides et existants."""
    candidates = set()
    for p in passages:
        try:
            candidates.add(uuid.UUID(str(p.document_id)))
        except (ValueError, TypeError, AttributeError):
            continue
    if not candidates:
        return set()
    return set(Document.objects.filter(pk__in=candidates).values_list('pk', flat=True))


def _merge_results(results, top_k):
    """Fusionne plusieurs RetrievalResult : passages alternes sans doublon (par passage_ref), au plus top_k."""
    if len(results) == 1:
        return results[0]
    merged, seen = [], set()
    for i in range(max((len(r.passages) for r in results), default=0)):
        for r in results:
            if i < len(r.passages) and r.passages[i].passage_ref not in seen and len(merged) < top_k:
                seen.add(r.passages[i].passage_ref)
                merged.append(r.passages[i])
    if merged:
        return RetrievalResult('ok', merged)
    return results[0]  # aucun passage : on garde le statut de la recherche principale


def format_passage(rank, passage):
    """Une entree du contexte, avec un tag [S<rang>] que le LLM pourra citer."""
    pages = ''
    if passage.page_start is not None:
        pages = f'p. {passage.page_start}'
        if passage.page_end and passage.page_end != passage.page_start:
            pages = f'pp. {passage.page_start}-{passage.page_end}'
    meta = ', '.join(x for x in (pages, passage.chapter) if x)
    header = f'[S{rank}]' + (f' ({meta})' if meta else '')
    return f'{header}\n{passage.text.strip()}'


@transaction.atomic
def build_generation_context(request: GenerationRequest, retriever=None, query=None, queries=None) -> GenerationContext:
    """Interroge A, enregistre les passages (snapshot) et le contexte formate.

    Met a jour request.status si le contexte est inutilisable.
    Un contexte existant pour cette demande est remplace.
    `query` remplace request.query pour la recherche.
    `queries` : plusieurs recherches dont les passages sont fusionnes (ex. la demande, puis les notions faibles) ;
    cela evite de diluer la demande de l'etudiant dans une requete unique.
    """
    retriever = retriever or get_retriever()
    top_k = _setting('GENERATION_TOP_K', 5)
    max_chars = _setting('GENERATION_MAX_CONTEXT_CHARS', 12000)
    min_chars = _setting('GENERATION_MIN_CONTEXT_CHARS', 200)

    search_queries = list(queries) if queries else [query if query is not None else request.query]
    try:
        results = [retriever.search(request.owner, q, request.scope, top_k) for q in search_queries]
        result = _merge_results(results, top_k)
    except Exception:  # A indisponible : on ne casse pas B
        result = None

    GenerationContext.objects.filter(request=request).delete()

    if result is None:
        status, passages = RS.ERROR, []
    else:
        status, passages = result.status, list(result.passages)

    if status == RS.OK and not passages:
        status = RS.EMPTY

    # Respecter le budget de taille du contexte
    kept, blocks, total = [], [], 0
    for passage in passages:
        block = format_passage(len(kept) + 1, passage)
        if kept and total + len(block) > max_chars:
            break
        kept.append(passage)
        blocks.append(block)
        total += len(block)

    if status == RS.OK and sum(len(p.text) for p in kept) < min_chars:
        status = RS.INSUFFICIENT

    context = GenerationContext.objects.create(
        request=request,
        retrieval_status=status,
        context_text='\n\n'.join(blocks),
    )

    known_docs = _existing_document_ids(kept)
    ContextPassage.objects.bulk_create(
        ContextPassage(
            context=context,
            rank=rank,
            passage_ref=p.passage_ref,
            document_id=_known_document_id(p.document_id, known_docs),
            page_start=p.page_start,
            page_end=p.page_end,
            chapter=p.chapter,
            text=p.text,
            score=p.score,
            figure_refs=list(p.figure_refs),
        )
        for rank, p in enumerate(kept, start=1)
    )

    if status == RS.ERROR:
        request.status = GenerationRequest.Status.FAILED
    elif status != RS.OK:
        request.status = GenerationRequest.Status.INSUFFICIENT_CONTEXT
    request.save(update_fields=['status', 'updated_at'])
    return context


def _known_document_id(value, known_docs):
    try:
        doc_id = uuid.UUID(str(value))
    except (ValueError, TypeError, AttributeError):
        return None
    return doc_id if doc_id in known_docs else None
