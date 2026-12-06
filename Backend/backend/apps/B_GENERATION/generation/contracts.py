"""Contrat d'echange entre le System A (recherche) et le System B (generation).

B ne depend que de ces structures, jamais des tables internes de A.
Quand RAG-03 sera pret, A fournira un retriever qui renvoie un RetrievalResult.
"""
from dataclasses import dataclass, field
from typing import List, Optional


@dataclass(frozen=True)
class RetrievedPassage:
    passage_ref: str
    text: str
    document_id: Optional[str] = None
    page_start: Optional[int] = None
    page_end: Optional[int] = None
    chapter: str = ''
    score: Optional[float] = None
    figure_refs: List[str] = field(default_factory=list)


@dataclass(frozen=True)
class RetrievalResult:
    # Valeurs : "ok", "insufficient", "empty", "error"
    status: str
    passages: List[RetrievedPassage] = field(default_factory=list)
    message: str = ''
