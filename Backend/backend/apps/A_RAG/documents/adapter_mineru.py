import os
import json
import tempfile
import logging
from importlib.metadata import PackageNotFoundError, version
from importlib.util import find_spec
from typing import Tuple, Optional, Dict, Any
from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage

from .models import Document

logger = logging.getLogger(__name__)

class MinerUAdapter:
    """
    Adapter to interface with the MinerU extraction engine.
    Handles file preparation and raw output retrieval.
    """

    def __init__(self):
        if find_spec("mineru") is not None:
            from mineru.parser import parse
            self.parse = parse
            self.fitz = None
            self.engine_name = "MinerU"
            try:
                self.engine_version = version("mineru")
            except PackageNotFoundError:
                self.engine_version = "unknown"
        else:
            self.parse = None
            try:
                import pymupdf
                self.fitz = pymupdf
                self.engine_name = "PyMuPDF"
                self.engine_version = pymupdf.VersionBind
                logger.warning("MinerU is not installed; using PyMuPDF text extraction.")
            except ImportError:
                self.fitz = None
                self.engine_name = None
                self.engine_version = None
                logger.error("Neither MinerU nor PyMuPDF is installed; extraction will fail.")

    def extract(self, document: Document) -> Tuple[Optional[Dict[str, Any]], Optional[Dict[str, Any]]]:
        """
        Extracts content from a Document.
        Returns a tuple of (middle_data, structured_data).
        """
        if not self.parse:
            if self.fitz is None:
                raise ImportError("Install MinerU or PyMuPDF to extract PDF documents.")
            return self._extract_with_pymupdf(document)

        # 1. Save binary data to a temporary file for MinerU to process
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
            tmp.write(document.file_data)
            tmp_path = tmp.name

        try:
            # 2. Call MinerU parser
            # tier="standard" as per experiments
            result = self.parse(tmp_path, tier="standard")

            # 3. Retrieve outputs
            middle_data = result.to_json()
            if isinstance(middle_data, str):
                middle_data = json.loads(middle_data)
            structured_data = result.structured_content()
            if isinstance(structured_data, str):
                structured_data = json.loads(structured_data)

            return middle_data, structured_data
        except Exception as e:
            logger.exception(f"MinerU extraction failed for document {document.id}: {e}")
            raise e
        finally:
            # 4. Cleanup temporary file
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    def _extract_with_pymupdf(self, document):
        """Extract searchable text from each page when MinerU is unavailable."""
        with self.fitz.open(stream=bytes(document.file_data), filetype="pdf") as pdf:
            pages = []
            for page_index, page in enumerate(pdf):
                text = page.get_text("text", sort=True).strip()
                blocks = [{"index": 0, "type": "text", "content": text}] if text else []
                pages.append({
                    "page_idx": page_index,
                    "dimensions": [float(page.rect.width), float(page.rect.height)],
                    "blocks": blocks,
                })
            metadata = pdf.metadata or {}
            middle_data = {
                "metadata": {
                    "title": metadata.get("title"),
                    "author": metadata.get("author"),
                    "page_count": len(pdf),
                    "producer": metadata.get("producer"),
                },
                "pages": pages,
            }
        return middle_data, {"pages": []}
