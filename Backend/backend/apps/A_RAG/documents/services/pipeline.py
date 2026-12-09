import logging

from ..models import Document, ExtractedDocument
from ..rag_indexing import DocumentIndexingService
from . import DocumentLifecycleService
from .extraction import ExtractionService

logger = logging.getLogger(__name__)


class DocumentProcessingService:
    """Run PDF extraction and vector indexing before marking a document ready."""

    def __init__(self, extraction_service=None, indexing_service=None):
        self.extraction_service = extraction_service or ExtractionService()
        self.indexing_service = indexing_service or DocumentIndexingService()

    def process_document(self, document_id):
        try:
            document = Document.objects.get(id=document_id)
            extracted = ExtractedDocument.objects.filter(document=document).first()
            if not extracted:
                extracted = self.extraction_service.process_document(document_id, mark_ready=False)
            elif document.status in (Document.Status.PENDING, Document.Status.ERROR):
                DocumentLifecycleService.transition_to(document, Document.Status.PROCESSING)
            elif document.status == Document.Status.READY:
                existing_chunks = document.chunks.all()
                return extracted, existing_chunks.first().generation if existing_chunks.exists() else "", existing_chunks.count()

            generation, chunk_count = self.indexing_service.index_document(extracted)
            document = extracted.document
            DocumentLifecycleService.transition_to(document, Document.Status.READY)
            logger.info(
                "Document %s indexed as generation %s with %s chunks.",
                document_id,
                generation,
                chunk_count,
            )
            return extracted, generation, chunk_count
        except Exception:
            document = Document.objects.filter(id=document_id).first()
            if document and document.status == Document.Status.PROCESSING:
                DocumentLifecycleService.transition_to(document, Document.Status.ERROR)
            logger.exception("Document processing failed for %s.", document_id)
            raise
