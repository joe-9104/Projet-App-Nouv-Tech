"""Service de résolution et d'association des concepts pédagogiques (LEARN-01)."""
import logging
import re
import threading
import unicodedata
from contextlib import contextmanager
from dataclasses import dataclass, field
from difflib import SequenceMatcher
from typing import Iterable, List, Optional, Sequence, Tuple, Union

from django.core.exceptions import ValidationError
from django.db import IntegrityError, connection, transaction

from ..models import Concept, ConceptProposal, QuestionConcept

logger = logging.getLogger(__name__)

_STOP_WORDS = frozenset({
    'a', 'au', 'aux', 'd', 'de', 'des', 'du', 'en', 'et', 'l', 'la', 'le', 'les',
    'ou', 'par', 'pour', 'sur', 'un', 'une', 'and', 'in', 'of', 'on', 'the', 'to',
})

# Mots trop généraux pour suffire à eux seuls lors d'une correspondance partielle par tokens
_WEAK_TOKENS = frozenset({
    'algorithme', 'algorithmes', 'algorithmique', 'methode', 'methodes',
    'systeme', 'systemes', 'modele', 'modeles', 'structure', 'structures',
    'donnees', 'donnee', 'graphe', 'graphes', 'theorie', 'analyse', 'calcul',
    'introduction', 'principe', 'principes', 'base', 'bases', 'concept', 'notion',
})

# Étiquettes trop vagues ou structurelles pour créer automatiquement un concept fiable
_GENERIC_LABELS = frozenset({
    'concept', 'notion', 'general', 'generalites', 'introduction', 'divers',
    'autre', 'autres', 'exercice', 'question', 'test', 'cours', 'chapitre',
    'partie', 'section', 'page', 'figure', 'resume', 'exemple',
})

_VOWELS = frozenset('aeiouy')
_CONCEPT_CATALOG_LOCK_KEY = 741852963
_LOCAL_LOCK = threading.RLock()

SIMILARITY_HIGH_THRESHOLD = 0.85
SIMILARITY_UNCERTAIN_THRESHOLD = 0.62
SIMILARITY_MARGIN = 0.08


@contextmanager
def _catalog_write_lock():
    """Sérialise les créations de concepts (advisory lock PostgreSQL + verrou local fallback)."""
    with _LOCAL_LOCK:
        if connection.vendor == 'postgresql':
            with connection.cursor() as cursor:
                cursor.execute('SELECT pg_advisory_xact_lock(%s)', [_CONCEPT_CATALOG_LOCK_KEY])
        yield


def normalize_concept_text(label: Optional[str]) -> str:
    """Normalise une étiquette (sans accents, minuscules, ponctuation nettoyée)."""
    text = unicodedata.normalize('NFKD', (label or '').strip().lower())
    text = ''.join(ch for ch in text if not unicodedata.combining(ch))
    text = re.sub(r'[^a-z0-9]+', ' ', text)
    return re.sub(r'\s+', ' ', text).strip()


def normalize_concept_code(label: Optional[str]) -> str:
    """Produit un code slug stable à partir d'une étiquette candidate."""
    normalized = normalize_concept_text(label)
    return normalized.replace(' ', '-') if normalized else ''


def _significant_tokens(normalized_text: str) -> set[str]:
    tokens = {t for t in normalized_text.split() if len(t) >= 2 and t not in _STOP_WORDS}
    return tokens or set(normalized_text.split())


def _concept_variants(concept: Concept) -> List[str]:
    raw_variants = [concept.code.replace('-', ' '), concept.nom, *(concept.aliases or [])]
    variants = []
    for item in raw_variants:
        if isinstance(item, str):
            norm = normalize_concept_text(item)
            if norm:
                variants.append(norm)
    return variants


def _best_similarity(norm_text: str, concept: Concept) -> float:
    return max(
        (SequenceMatcher(None, norm_text, variant).ratio() for variant in _concept_variants(concept)),
        default=0.0,
    )


def _is_discriminant_token_match(candidate_tokens: set[str], variant_tokens: set[str]) -> bool:
    """Vérifie qu'une inclusion par tokens est suffisamment discriminante."""
    if not candidate_tokens or not variant_tokens:
        return False
    common = candidate_tokens & variant_tokens
    if not common:
        return False
    # Au moins un token porteur de sens (non faible) doit figurer dans l'intersection
    if all(tok in _WEAK_TOKENS for tok in common):
        return False

    if variant_tokens <= candidate_tokens:
        # Le candidat contient tout le nom du concept (ex: "algorithme de parcours en largeur dans un graphe")
        if len(variant_tokens) >= 2:
            return len(variant_tokens) / len(candidate_tokens) >= 0.35
        return len(candidate_tokens) <= 2

    if candidate_tokens <= variant_tokens:
        # Le candidat est un sous-ensemble du concept : exige au moins 2 tokens et forte couverture
        return len(candidate_tokens) >= 2 and (len(candidate_tokens) / len(variant_tokens)) >= 0.6

    return False


def _looks_meaningful_token(token: str, raw: str) -> bool:
    if len(set(token)) < 2 or re.search(r'(.)\1{2,}', token):
        return False
    if token.isdigit():
        return False
    # Rejeter les chaînes alphanumériques aléatoires (ex: "xyz123")
    if any(ch.isdigit() for ch in token) and any(ch.isalpha() for ch in token):
        return False
    # Autoriser les acronymes courts en majuscules présents dans l'étiquette brute (ex: BFS, DFS, SQL)
    raw_acronyms = {w.lower() for w in re.findall(r'\b[A-Z]{2,4}\b', raw)}
    if len(token) <= 4 and token in raw_acronyms and any(ch.isalpha() for ch in token):
        return True
    # Un mot standard d'au moins 3 caractères doit contenir au moins une voyelle
    if len(token) >= 3 and not any(ch in _VOWELS for ch in token):
        return False
    return True


def _question_context_text(question) -> str:
    if question is None:
        return ''
    parts = [
        getattr(question, 'text', '') or '',
        getattr(question, 'explanation', '') or '',
    ]
    sources = getattr(question, 'sources', None)
    if sources is not None and hasattr(sources, 'all'):
        try:
            parts.extend(getattr(p, 'text', '') or '' for p in sources.all())
        except Exception:
            pass
    return normalize_concept_text(' '.join(parts))


def _is_reliable_new_concept(raw: str, norm_text: str, norm_code: str, question=None) -> Tuple[bool, str]:
    """Vérifie qu'un concept inconnu est suffisamment pertinent et fiable pour être créé automatiquement."""
    if len(norm_text) < 3 or len(norm_code) > 128:
        return False, 'Étiquette trop courte ou hors bornes.'
    if not any(ch.isalpha() for ch in norm_text):
        return False, 'Étiquette sans caractère alphabétique.'
    if re.fullmatch(r'(chapitre|partie|section|page|figure|module)\s+\d+', norm_text):
        return False, 'Étiquette structurelle non conceptuelle.'

    tokens = _significant_tokens(norm_text)
    if not tokens or all(t in _GENERIC_LABELS for t in tokens):
        return False, 'Étiquette trop générique pour créer un concept fiable.'

    # Rejeter les tokens sans signification (caractères répétés, absence de voyelle hors acronyme)
    if not all(_looks_meaningful_token(t, raw) for t in tokens):
        return False, 'Étiquette sans signification détectée.'

    # Un concept d'un seul mot (ex. "Dijkstra") est accepté s'il est significatif et non faible
    if len(tokens) == 1:
        only = next(iter(tokens))
        if only in _WEAK_TOKENS:
            return False, 'Mot unique trop général pour créer un concept.'
        # Si un contexte de question existe et que le mot n'est pas un nom propre/acronyme courant,
        # vérifier qu'il n'est pas purement numérique/aléatoire (déjà filtré ci-dessus).
        _ = _question_context_text(question)

    return True, ''


@dataclass(frozen=True)
class ConceptResolutionResult:
    """Résultat de la résolution d'un concept candidat dans le catalogue."""

    candidate: str
    normalized_text: str
    normalized_code: str
    status: str  # "matched" | "fuzzy_matched" | "new_reliable" | "created" | "uncertain" | "ambiguous" | "unknown"
    confidence: str  # "high" | "medium" | "low"
    concept: Optional[Concept] = None
    ambiguous_candidates: List[str] = field(default_factory=list)
    reason: str = ''
    auto_created: bool = False

    @property
    def resolved(self) -> bool:
        return self.concept is not None


def resolve_concept_candidate(candidate_label: Optional[str], question=None) -> ConceptResolutionResult:
    """Recherche un concept du catalogue correspondant à une proposition candidate."""
    raw = (candidate_label or '').strip()
    norm_text = normalize_concept_text(raw)
    norm_code = normalize_concept_code(raw)
    qid = getattr(question, 'pk', None)
    logger.info('[C][CONCEPT_RESOLUTION][START] label=%r question_id=%s', raw, qid)

    if not norm_text or not norm_code:
        logger.warning('[C][CONCEPT_RESOLUTION][NEW_PROPOSAL] label=%r reason=%s', candidate_label, 'Concept candidat vide.')
        return ConceptResolutionResult(
            candidate=raw,
            normalized_text='',
            normalized_code='',
            status='unknown',
            confidence=QuestionConcept.MappingConfidence.LOW,
            reason='Concept candidat vide.',
        )

    concepts = list(Concept.objects.all())

    # 1. Correspondance exacte sur le code métier
    for concept in concepts:
        if concept.code.lower() == norm_code:
            logger.info(
                '[C][CONCEPT_RESOLUTION][EXACT_MATCH] concept=%r code=%s confidence=%s reason=%s',
                concept.nom, concept.code, QuestionConcept.MappingConfidence.HIGH, 'Correspondance exacte sur le code.',
            )
            return ConceptResolutionResult(
                candidate=raw,
                normalized_text=norm_text,
                normalized_code=norm_code,
                status='matched',
                confidence=QuestionConcept.MappingConfidence.HIGH,
                concept=concept,
                reason='Correspondance exacte sur le code.',
            )

    # 2. Correspondance exacte normalisée sur le nom ou un alias
    exact_matches = [c for c in concepts if norm_text in _concept_variants(c)]
    if len(exact_matches) == 1:
        matched = exact_matches[0]
        is_alias = norm_text != normalize_concept_text(matched.nom) and norm_text != normalize_concept_text(matched.code.replace('-', ' '))
        tag = 'ALIAS_MATCH' if is_alias else 'EXACT_MATCH'
        logger.info(
            '[C][CONCEPT_RESOLUTION][%s] concept=%r code=%s confidence=%s reason=%s',
            tag, matched.nom, matched.code, QuestionConcept.MappingConfidence.HIGH,
            'Correspondance exacte normalisée sur le nom ou un alias.',
        )
        return ConceptResolutionResult(
            candidate=raw,
            normalized_text=norm_text,
            normalized_code=norm_code,
            status='matched',
            confidence=QuestionConcept.MappingConfidence.HIGH,
            concept=matched,
            reason='Correspondance exacte normalisée sur le nom ou un alias.',
        )
    if len(exact_matches) > 1:
        codes = [c.code for c in exact_matches]
        logger.warning(
            '[C][CONCEPT_RESOLUTION][AMBIGUOUS] label=%r candidates=%s confidence=%s reason=%s',
            raw, codes, QuestionConcept.MappingConfidence.LOW, 'Plusieurs concepts correspondent exactement.',
        )
        return ConceptResolutionResult(
            candidate=raw,
            normalized_text=norm_text,
            normalized_code=norm_code,
            status='ambiguous',
            confidence=QuestionConcept.MappingConfidence.LOW,
            ambiguous_candidates=codes,
            reason='Plusieurs concepts correspondent exactement.',
        )

    # 3. Correspondance partielle discriminante par tokens significatifs
    candidate_tokens = _significant_tokens(norm_text)
    partial_matches: List[Concept] = []
    if candidate_tokens:
        for concept in concepts:
            variants = _concept_variants(concept)
            if any(_is_discriminant_token_match(candidate_tokens, _significant_tokens(v)) for v in variants):
                partial_matches.append(concept)

    if len(partial_matches) == 1:
        return ConceptResolutionResult(
            candidate=raw,
            normalized_text=norm_text,
            normalized_code=norm_code,
            status='fuzzy_matched',
            confidence=QuestionConcept.MappingConfidence.MEDIUM,
            concept=partial_matches[0],
            reason='Correspondance partielle discriminante unique.',
        )
    if len(partial_matches) > 1:
        codes = [c.code for c in partial_matches]
        logger.warning('Concept candidat ambigu (%r) -> correspondances partielles multiples: %s', raw, codes)
        return ConceptResolutionResult(
            candidate=raw,
            normalized_text=norm_text,
            normalized_code=norm_code,
            status='ambiguous',
            confidence=QuestionConcept.MappingConfidence.LOW,
            ambiguous_candidates=codes,
            reason='Plusieurs concepts correspondent partiellement.',
        )

    # Si le candidat est inclus dans plusieurs concepts (même avec 1 seul token, ex: "Parcours") -> ambigu
    if candidate_tokens:
        subset_matches = [
            c for c in concepts
            if any(candidate_tokens <= _significant_tokens(v) for v in _concept_variants(c) if _significant_tokens(v))
        ]
        if len(subset_matches) > 1:
            codes = [c.code for c in subset_matches]
            logger.warning('Concept candidat ambigu (%r) -> inclus dans plusieurs concepts: %s', raw, codes)
            return ConceptResolutionResult(
                candidate=raw,
                normalized_text=norm_text,
                normalized_code=norm_code,
                status='ambiguous',
                confidence=QuestionConcept.MappingConfidence.LOW,
                ambiguous_candidates=codes,
                reason='Terme trop général correspondant à plusieurs concepts du catalogue.',
            )

    # 4. Comparaison des scores de similarité avec marge minimale de confiance
    scored = sorted(
        ((c, _best_similarity(norm_text, c)) for c in concepts),
        key=lambda item: item[1],
        reverse=True,
    )
    if scored:
        best_concept, best_score = scored[0]
        second_score = scored[1][1] if len(scored) > 1 else 0.0

        if best_score >= SIMILARITY_HIGH_THRESHOLD:
            if (best_score - second_score) >= SIMILARITY_MARGIN:
                logger.info(
                    '[C][CONCEPT_RESOLUTION][SIMILARITY_MATCH] concept=%r code=%s similarity=%.3f confidence=%s reason=%s',
                    best_concept.nom, best_concept.code, best_score, QuestionConcept.MappingConfidence.MEDIUM,
                    'Forte similarité textuelle univoque avec un concept existant.',
                )
                return ConceptResolutionResult(
                    candidate=raw,
                    normalized_text=norm_text,
                    normalized_code=norm_code,
                    status='fuzzy_matched',
                    confidence=QuestionConcept.MappingConfidence.MEDIUM,
                    concept=best_concept,
                    reason='Forte similarité textuelle univoque avec un concept existant.',
                )
            close_codes = [
                c.code for c, score in scored
                if score >= max(SIMILARITY_UNCERTAIN_THRESHOLD, best_score - SIMILARITY_MARGIN)
            ]
            logger.warning('Scores de similarité trop proches pour %r: %s', raw, close_codes)
            return ConceptResolutionResult(
                candidate=raw,
                normalized_text=norm_text,
                normalized_code=norm_code,
                status='ambiguous',
                confidence=QuestionConcept.MappingConfidence.LOW,
                ambiguous_candidates=close_codes,
                reason='Plusieurs concepts ont des scores de similarité trop proches.',
            )

        close_sim = [c for c, score in scored if score >= SIMILARITY_UNCERTAIN_THRESHOLD]
        if len(close_sim) > 1:
            codes = [c.code for c in close_sim]
            logger.warning('Concept candidat ambigu par similarité (%r): %s', raw, codes)
            return ConceptResolutionResult(
                candidate=raw,
                normalized_text=norm_text,
                normalized_code=norm_code,
                status='ambiguous',
                confidence=QuestionConcept.MappingConfidence.LOW,
                ambiguous_candidates=codes,
                reason='Plusieurs concepts existants sont similaires.',
            )
        if len(close_sim) == 1:
            codes = [close_sim[0].code]
            logger.warning('Correspondance incertaine (%r) proche de %s', raw, codes)
            return ConceptResolutionResult(
                candidate=raw,
                normalized_text=norm_text,
                normalized_code=norm_code,
                status='uncertain',
                confidence=QuestionConcept.MappingConfidence.LOW,
                ambiguous_candidates=codes,
                reason='Correspondance incertaine avec un concept existant (risque de doublon).',
            )

    # 5. Concept réellement nouveau : vérifier que son identification est suffisamment fiable
    reliable, reason = _is_reliable_new_concept(raw, norm_text, norm_code, question=question)
    if not reliable:
        logger.warning('Concept candidat peu fiable (%r): %s', raw, reason)
        return ConceptResolutionResult(
            candidate=raw,
            normalized_text=norm_text,
            normalized_code=norm_code,
            status='unknown',
            confidence=QuestionConcept.MappingConfidence.LOW,
            reason=reason,
        )

    return ConceptResolutionResult(
        candidate=raw,
        normalized_text=norm_text,
        normalized_code=norm_code,
        status='new_reliable',
        confidence=QuestionConcept.MappingConfidence.MEDIUM,
        reason='Nouveau concept fiable prêt à être enregistré.',
    )


def _get_or_create_concept_safe(
    code: str,
    nom: str,
    description: str = '',
) -> Tuple[Concept, bool]:
    """Crée un concept dans une transaction verrouillée avec vérification anti-doublon."""
    with transaction.atomic():
        with _catalog_write_lock():
            existing = Concept.objects.filter(code=code).first()
            if existing is not None:
                return existing, False

            norm_nom = normalize_concept_text(nom)
            for candidate in Concept.objects.all():
                if norm_nom in _concept_variants(candidate):
                    return candidate, False

            try:
                with transaction.atomic():
                    return Concept.objects.get_or_create(
                        code=code,
                        defaults={'nom': nom[:255], 'description': description},
                    )
            except IntegrityError:
                return Concept.objects.get(code=code), False


def link_question_to_concept(
    question,
    concept: Concept,
    mapping_confidence: str = QuestionConcept.MappingConfidence.HIGH,
    source: str = QuestionConcept.Source.MANUAL,
) -> QuestionConcept:
    """Crée ou met à jour une association QuestionConcept sans doublon."""
    link, created = QuestionConcept.objects.get_or_create(
        question=question,
        concept=concept,
        defaults={
            'mapping_confidence': mapping_confidence,
            'source': source,
        },
    )
    if not created and (link.mapping_confidence != mapping_confidence or link.source != source):
        link.mapping_confidence = mapping_confidence
        link.source = source
        link.save(update_fields=['mapping_confidence', 'source'])
    tag = 'CREATED' if created else 'REUSED'
    logger.info(
        '[C][QUESTION_CONCEPT][%s] question_id=%s concept_code=%s mapping_confidence=%s source=%s',
        tag, getattr(question, 'pk', None), concept.code, link.mapping_confidence, link.source,
    )
    return link


def _record_concept_proposal(question, res: ConceptResolutionResult) -> Optional[ConceptProposal]:
    """Enregistre une proposition inconnue, incertaine ou ambiguë sans créer de doublon."""
    if not res.normalized_code:
        return None
    reason_type = (
        ConceptProposal.ReasonType.AMBIGUOUS
        if res.status == 'ambiguous' or res.ambiguous_candidates
        else ConceptProposal.ReasonType.UNKNOWN
    )
    proposal, created = ConceptProposal.objects.get_or_create(
        question=question,
        normalized_code=res.normalized_code,
        defaults={
            'candidate_label': res.candidate[:255],
            'reason_type': reason_type,
            'ambiguous_candidates': list(res.ambiguous_candidates),
            'status': ConceptProposal.Status.PENDING,
        },
    )
    if not created and proposal.status == ConceptProposal.Status.PENDING:
        updated_fields = []
        if proposal.reason_type != reason_type:
            proposal.reason_type = reason_type
            updated_fields.append('reason_type')
        if proposal.ambiguous_candidates != list(res.ambiguous_candidates):
            proposal.ambiguous_candidates = list(res.ambiguous_candidates)
            updated_fields.append('ambiguous_candidates')
        if updated_fields:
            proposal.save(update_fields=[*updated_fields, 'updated_at'])
    if created:
        logger.info(
            '[C][CONCEPT_PROPOSAL][CREATED] proposal_id=%s label=%r reason=%s question_id=%s',
            proposal.pk, proposal.candidate_label, proposal.reason_type, getattr(question, 'pk', None),
        )
    return proposal


def _ensure_pending_proposal(proposal: ConceptProposal) -> ConceptProposal:
    locked = ConceptProposal.objects.select_for_update().get(pk=proposal.pk)
    if locked.status != ConceptProposal.Status.PENDING:
        raise ValidationError(f'La proposition {locked.pk} a déjà été traitée ({locked.status}).')
    return locked


@transaction.atomic
def approve_proposal_with_existing_concept(
    proposal: ConceptProposal,
    concept: Concept,
    mapping_confidence: str = QuestionConcept.MappingConfidence.HIGH,
) -> QuestionConcept:
    """Valide une proposition pending en la rattachant à un Concept existant."""
    locked = _ensure_pending_proposal(proposal)
    locked.resolved_concept = concept
    locked.status = ConceptProposal.Status.APPROVED
    locked.save(update_fields=['resolved_concept', 'status', 'updated_at'])
    proposal.resolved_concept = locked.resolved_concept
    proposal.status = locked.status
    return link_question_to_concept(
        question=locked.question,
        concept=concept,
        mapping_confidence=mapping_confidence,
        source=QuestionConcept.Source.MANUAL,
    )


@transaction.atomic
def approve_proposal_create_concept(
    proposal: ConceptProposal,
    code: Optional[str] = None,
    nom: Optional[str] = None,
    description: str = '',
) -> QuestionConcept:
    """Crée un nouveau Concept pour une proposition pending inconnue et crée l'association.

    Refuse de transformer automatiquement une proposition ambiguë en nouveau concept.
    """
    locked = _ensure_pending_proposal(proposal)
    if locked.reason_type == ConceptProposal.ReasonType.AMBIGUOUS:
        raise ValidationError(
            'Une proposition ambiguë ne peut pas être automatiquement transformée en nouveau concept.'
        )
    concept_code = normalize_concept_code(code or locked.normalized_code or locked.candidate_label)
    concept_nom = (nom or locked.candidate_label).strip()
    concept, _ = _get_or_create_concept_safe(concept_code, concept_nom, description=description)
    link = approve_proposal_with_existing_concept(locked, concept)
    proposal.resolved_concept = locked.resolved_concept
    proposal.status = locked.status
    return link


@transaction.atomic
def reject_proposal(proposal: ConceptProposal) -> ConceptProposal:
    """Rejette une proposition pending sans créer de Concept ni d'association."""
    locked = _ensure_pending_proposal(proposal)
    locked.status = ConceptProposal.Status.REJECTED
    locked.save(update_fields=['status', 'updated_at'])
    proposal.status = locked.status
    return locked


def associate_question_concepts(
    question,
    candidate_labels: Optional[Union[str, Sequence[str], Iterable[str]]] = None,
    source: str = QuestionConcept.Source.LLM,
) -> List[ConceptResolutionResult]:
    """Résout un ou plusieurs concepts candidats pour une question.

    - Réutilise un concept existant si trouvé de manière fiable.
    - Crée automatiquement un nouveau concept dans une transaction verrouillée si l'identification
      est fiable et qu'il n'y a aucun risque de doublon.
    - Enregistre une ConceptProposal (pending) si la correspondance est ambiguë, incertaine ou peu fiable.
    """
    if candidate_labels is None:
        raw_labels = [getattr(question, 'concept_label', '')]
    elif isinstance(candidate_labels, str):
        raw_labels = [candidate_labels]
    else:
        raw_labels = list(candidate_labels)

    results: List[ConceptResolutionResult] = []
    for label in raw_labels:
        res = resolve_concept_candidate(label, question=question)
        if res.resolved and res.concept is not None:
            link_question_to_concept(
                question=question,
                concept=res.concept,
                mapping_confidence=res.confidence,
                source=source,
            )
            results.append(res)
        elif res.status == 'new_reliable':
            with transaction.atomic():
                with _catalog_write_lock():
                    # Re-vérifier sous verrou qu'une requête concurrente n'a pas créé le concept entre-temps
                    recheck = resolve_concept_candidate(label, question=question)
                    if recheck.resolved and recheck.concept is not None:
                        concept, created = recheck.concept, False
                        confidence = recheck.confidence
                        status = recheck.status
                    elif recheck.status in ('ambiguous', 'uncertain', 'unknown'):
                        _record_concept_proposal(question, recheck)
                        results.append(recheck)
                        continue
                    else:
                        concept, created = _get_or_create_concept_safe(res.normalized_code, res.candidate)
                        confidence = res.confidence
                        status = 'created' if created else 'matched'

                    link_question_to_concept(
                        question=question,
                        concept=concept,
                        mapping_confidence=confidence,
                        source=source,
                    )
            results.append(
                ConceptResolutionResult(
                    candidate=res.candidate,
                    normalized_text=res.normalized_text,
                    normalized_code=res.normalized_code,
                    status=status,
                    confidence=confidence,
                    concept=concept,
                    reason='Nouveau concept créé automatiquement.' if created else 'Concept existant réutilisé après vérification anti-doublon.',
                    auto_created=created,
                )
            )
        else:
            _record_concept_proposal(question, res)
            results.append(res)
    return results
