"""Retriever branche sur le System A (recherche vectorielle RAG de apps.A_RAG.documents).

Activation (dans settings.py ou apps/B_GENERATION/.env.b) :

    GENERATION_RETRIEVER=apps.B_GENERATION.generation.services.a_rag_retriever.ARagRetriever

Perimetre accepte (champ "scope" d'une demande) :

    {"document_ids": ["<uuid>", ...], "page_range": {"start": 3, "end": 12}}

- sans "document_ids" : tous les documents de l'etudiant qui sont indexes ;
- seuls les documents appartenant a l'etudiant sont interroges (les autres sont ignores) ;
- les figures associees aux passages sont ajoutees au texte ("Figure p. N : legende") et listees dans figure_refs ;
- les numeros de page sont ceux du System A (page_index de l'extraction, qui commence a 0), sans conversion.
"""
import logging
import uuid

from ..contracts import RetrievalResult, RetrievedPassage

logger = logging.getLogger(__name__)

# Statuts renvoyes par DocumentSearchService (System A) -> statuts de B
_A_TO_B = {
    'ok': 'ok',
    'insufficient_results': 'insufficient',
    'no_results': 'empty',
    'not_indexed': 'empty',
}


def _page_range(scope):
    """Accepte {"page_range": {"start": 1, "end": 5}} ou {"pages": [1, 5]}."""
    rng = (scope or {}).get('page_range')
    if isinstance(rng, dict):
        return {'start': rng.get('start'), 'end': rng.get('end')}
    pages = (scope or {}).get('pages')
    if isinstance(pages, (list, tuple)) and len(pages) == 2:
        return {'start': pages[0], 'end': pages[1]}
    return None


def _valid_uuids(values):
    ids = []
    for value in values or []:
        try:
            ids.append(uuid.UUID(str(value)))
        except (ValueError, TypeError):
            logger.warning('document_id ignore (UUID invalide): %r', value)
    return ids


class ARagRetriever:
    def __init__(self, search_service=None):
        self._service = search_service  # injectable (tests) ; sinon DocumentSearchService() au 1er appel

    def _search_service(self):
        if self._service is None:
            from apps.A_RAG.documents.rag_indexing import DocumentSearchService
            self._service = DocumentSearchService()
        return self._service

    def search(self, owner, query, scope, top_k=5):
        from apps.A_RAG.documents.models import Document
        from apps.A_RAG.documents.rag_indexing import IndexingError, build_visual_assets

        documents = Document.objects.filter(owner=owner)
        wanted = (scope or {}).get('document_ids')
        if wanted:
            documents = documents.filter(pk__in=_valid_uuids(wanted))
        else:
            documents = documents.filter(chunks__isnull=False).distinct()
        documents = list(documents)
        if not documents:
            return RetrievalResult('empty', message='Aucun document disponible pour cette demande')

        page_range = _page_range(scope)
        service = self._search_service()
        statuses, chunks = [], []
        try:
            for document in documents:
                outcome = service.search(document, query, page_range, top_k)
                statuses.append(outcome['status'])
                chunks.extend(outcome['results'])
        except IndexingError as exc:
            logger.warning('Recherche System A indisponible: %s', exc)
            return RetrievalResult('error', message=str(exc))

        chunks.sort(key=lambda c: c.relevance_score, reverse=True)
        passages = [self._to_passage(chunk, build_visual_assets) for chunk in chunks[:top_k]]
        if passages:
            return RetrievalResult('ok', passages)
        for a_status in ('insufficient_results', 'no_results', 'not_indexed'):
            if a_status in statuses:
                return RetrievalResult(_A_TO_B[a_status], message=f'System A: {a_status}')
        return RetrievalResult('empty')

    @staticmethod
    def _to_passage(chunk, build_visual_assets):
        assets = build_visual_assets(chunk)
        text = chunk.text
        captions = [f"Figure p. {a['page']} : {a['caption']}" if a.get('caption') else None for a in assets]
        captions = [c for c in captions if c]
        if captions:
            text = text + '\n' + '\n'.join(captions)
        return RetrievedPassage(
            passage_ref=chunk.id,
            text=text,
            document_id=str(chunk.document_id),
            page_start=chunk.page_start,
            page_end=chunk.page_end,
            chapter=chunk.section_title or '',
            score=round(float(chunk.relevance_score), 4),
            figure_refs=[a['asset_id'] for a in assets],
        )


class ARagLightRetriever(ARagRetriever):
    """Meme recherche que ARagRetriever, mais avec l'encodeur leger (voir dev_encoder.py).

    Pour tester l'integration sur une machine sans torch ni modele d'embeddings, avec des documents
    prepares par la commande `seed_demo_course` (qui utilise le meme encodeur). Ne pas utiliser en production.

    Une similarite de mots donne des scores bien plus bas qu'un vrai modele d'embeddings : le seuil de
    pertinence de System A (RAG_RELEVANCE_THRESHOLD) est donc abaisse pendant cette recherche seulement.
    """

    LIGHT_RELEVANCE_THRESHOLD = 0.05

    def search(self, owner, query, scope, top_k=5):
        from django.test.utils import override_settings
        with override_settings(RAG_RELEVANCE_THRESHOLD=self.LIGHT_RELEVANCE_THRESHOLD):
            return super().search(owner, query, scope, top_k)

    def _search_service(self):
        if self._service is None:
            from apps.A_RAG.documents.rag_indexing import DocumentSearchService
            from .dev_encoder import HashingEncoder
            self._service = DocumentSearchService(encoder=HashingEncoder())
        return self._service
