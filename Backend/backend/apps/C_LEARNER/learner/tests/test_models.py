# Propriétaire : C1.
import json
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.db import IntegrityError, connection, connections, transaction
from django.test import TestCase, TransactionTestCase

from apps.B_GENERATION.generation.contracts import RetrievalResult, RetrievedPassage
from apps.B_GENERATION.generation.models import GenerationRequest
from apps.B_GENERATION.generation.services.llm_client import LLMResponse
from apps.B_GENERATION.quizzes.models import Question, QuizActivity
from apps.B_GENERATION.quizzes.services.quiz_generator import generate_quiz
from apps.C_LEARNER.learner.models import Concept, ConceptProposal, QuestionConcept
from apps.C_LEARNER.learner.services.concepts import (
    _get_or_create_concept_safe,
    approve_proposal_create_concept,
    approve_proposal_with_existing_concept,
    associate_question_concepts,
    link_question_to_concept,
    normalize_concept_code,
    reject_proposal,
    resolve_concept_candidate,
)


class _FakeLLM:
    model_name = 'fake-llm'

    def __init__(self, payload: dict):
        self.payload = payload

    def generate(self, system: str, user: str) -> LLMResponse:
        return LLMResponse(text=json.dumps(self.payload), model=self.model_name)


class _FakeRetriever:
    def search(self, owner, query, scope, top_k=5):
        return RetrievalResult(
            status='ok',
            passages=[
                RetrievedPassage(
                    passage_ref='chk_1',
                    text=(
                        'Le parcours en largeur (BFS, Breadth-First Search) explore un graphe niveau par niveau '
                        'à partir d’un sommet source. Il utilise une file FIFO pour mémoriser les sommets découverts '
                        'et garantit de trouver le plus court chemin en nombre d’arêtes dans un graphe non pondéré.'
                    ),
                    document_id='doc_1',
                    page_start=1,
                    page_end=1,
                    chapter='Graphes',
                    score=0.95,
                )
            ],
        )


class ConceptAndQuestionAssociationTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(username='student1', password='secret')
        self.activity = QuizActivity.objects.create(
            owner=self.user,
            title='Quiz Graphes',
            course_key='doc_1',
        )
        self.q1 = Question.objects.create(
            activity=self.activity,
            position=1,
            text='Quel algorithme explore un graphe niveau par niveau ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='Parcours en largeur',
        )
        self.q2 = Question.objects.create(
            activity=self.activity,
            position=2,
            text='Quelle structure utilise le parcours en largeur ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='File FIFO',
        )

    def test_create_concept(self):
        concept = Concept.objects.create(
            code='bfs',
            nom='Parcours en largeur',
            description="Algorithme de parcours d'un graphe niveau par niveau.",
        )
        self.assertEqual(concept.code, 'bfs')
        self.assertEqual(concept.nom, 'Parcours en largeur')
        self.assertIn('Parcours en largeur', str(concept))

    def test_concept_code_must_be_unique(self):
        Concept.objects.create(code='bfs', nom='Parcours en largeur')
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Concept.objects.create(code='bfs', nom='Breadth-First Search')

    def test_associate_question_to_one_concept(self):
        concept = Concept.objects.create(code='bfs', nom='Parcours en largeur')
        link = QuestionConcept.objects.create(
            question=self.q1,
            concept=concept,
            mapping_confidence=QuestionConcept.MappingConfidence.HIGH,
            source=QuestionConcept.Source.MANUAL,
        )
        self.assertEqual(link.question, self.q1)
        self.assertEqual(link.concept, concept)
        self.assertEqual(self.q1.concepts.count(), 1)
        self.assertEqual(self.q1.concepts.first(), concept)

    def test_associate_question_to_multiple_concepts(self):
        c1 = Concept.objects.create(code='bfs', nom='Parcours en largeur')
        c2 = Concept.objects.create(code='file-fifo', nom='File FIFO')
        QuestionConcept.objects.create(
            question=self.q1,
            concept=c1,
            mapping_confidence=QuestionConcept.MappingConfidence.HIGH,
        )
        QuestionConcept.objects.create(
            question=self.q1,
            concept=c2,
            mapping_confidence=QuestionConcept.MappingConfidence.MEDIUM,
        )
        codes = list(self.q1.concepts.values_list('code', flat=True))
        self.assertEqual(sorted(codes), ['bfs', 'file-fifo'])

    def test_associate_multiple_questions_to_same_concept(self):
        concept = Concept.objects.create(code='bfs', nom='Parcours en largeur')
        QuestionConcept.objects.create(question=self.q1, concept=concept)
        QuestionConcept.objects.create(question=self.q2, concept=concept)
        self.assertEqual(concept.questions.count(), 2)
        self.assertEqual(set(concept.questions.values_list('id', flat=True)), {self.q1.id, self.q2.id})

    def test_duplicate_question_concept_is_forbidden(self):
        concept = Concept.objects.create(code='bfs', nom='Parcours en largeur')
        QuestionConcept.objects.create(question=self.q1, concept=concept)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                QuestionConcept.objects.create(question=self.q1, concept=concept)

    def test_retrieve_concepts_and_confidence_from_question(self):
        c1 = Concept.objects.create(code='bfs', nom='Parcours en largeur')
        c2 = Concept.objects.create(code='graphes', nom='Théorie des graphes')
        QuestionConcept.objects.create(
            question=self.q1,
            concept=c1,
            mapping_confidence=QuestionConcept.MappingConfidence.HIGH,
            source=QuestionConcept.Source.MANUAL,
        )
        QuestionConcept.objects.create(
            question=self.q1,
            concept=c2,
            mapping_confidence=QuestionConcept.MappingConfidence.LOW,
            source=QuestionConcept.Source.LLM,
        )

        links = {link.concept.code: link for link in self.q1.concept_links.select_related('concept')}
        self.assertEqual(set(links.keys()), {'bfs', 'graphes'})
        self.assertEqual(links['bfs'].mapping_confidence, QuestionConcept.MappingConfidence.HIGH)
        self.assertEqual(links['bfs'].source, QuestionConcept.Source.MANUAL)
        self.assertEqual(links['graphes'].mapping_confidence, QuestionConcept.MappingConfidence.LOW)
        self.assertEqual(links['graphes'].source, QuestionConcept.Source.LLM)


class ConceptResolutionServiceTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(username='student2', password='secret')
        self.activity = QuizActivity.objects.create(
            owner=self.user,
            title='Quiz Algo',
            course_key='doc_1',
        )
        self.bfs = Concept.objects.create(
            code='parcours-en-largeur',
            nom='Parcours en largeur',
            aliases=['BFS', 'Breadth First Search'],
        )
        self.dfs = Concept.objects.create(
            code='parcours-en-profondeur',
            nom='Parcours en profondeur',
            aliases=['DFS'],
        )

    def test_normalize_concept_code(self):
        self.assertEqual(normalize_concept_code('  Théorie des Graphes! '), 'theorie-des-graphes')

    def test_resolve_exact_code_and_alias_with_high_confidence(self):
        res_name = resolve_concept_candidate('parcours en largeur')
        self.assertTrue(res_name.resolved)
        self.assertEqual(res_name.concept, self.bfs)
        self.assertEqual(res_name.confidence, QuestionConcept.MappingConfidence.HIGH)

        res_alias = resolve_concept_candidate('BFS')
        self.assertTrue(res_alias.resolved)
        self.assertEqual(res_alias.concept, self.bfs)
        self.assertEqual(res_alias.confidence, QuestionConcept.MappingConfidence.HIGH)

    def test_resolve_partial_unique_match_with_medium_confidence(self):
        res = resolve_concept_candidate('algorithme de parcours en largeur dans un graphe')
        self.assertTrue(res.resolved)
        self.assertEqual(res.concept, self.bfs)
        self.assertEqual(res.status, 'fuzzy_matched')
        self.assertEqual(res.confidence, QuestionConcept.MappingConfidence.MEDIUM)

    def test_resolve_similarity_typo_reuses_existing_concept(self):
        res = resolve_concept_candidate('Parcour en largeur')
        self.assertTrue(res.resolved)
        self.assertEqual(res.concept, self.bfs)
        self.assertEqual(res.status, 'fuzzy_matched')
        self.assertEqual(res.confidence, QuestionConcept.MappingConfidence.MEDIUM)

    def test_new_reliable_concept_is_auto_created_and_reused_without_duplicate(self):
        q1 = Question.objects.create(
            activity=self.activity,
            position=1,
            text='Question sur Bellman-Ford ?',
            question_type=QuestionConcept.Source.LLM and Question.QuestionType.SINGLE,
            concept_label='Algorithme de Bellman-Ford',
        )
        q2 = Question.objects.create(
            activity=self.activity,
            position=2,
            text='Deuxième question sur Bellman-Ford ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='algorithme de bellman ford',
        )
        before_count = Concept.objects.count()
        res1 = associate_question_concepts(q1)
        res2 = associate_question_concepts(q2)

        self.assertEqual(Concept.objects.count(), before_count + 1)
        self.assertEqual(res1[0].status, 'created')
        self.assertTrue(res1[0].auto_created)
        self.assertEqual(res2[0].status, 'matched')
        self.assertFalse(res2[0].auto_created)
        self.assertEqual(q1.concepts.get().code, 'algorithme-de-bellman-ford')
        self.assertEqual(q2.concepts.get().code, 'algorithme-de-bellman-ford')
        self.assertEqual(ConceptProposal.objects.count(), 0)

    def test_uncertain_or_generic_concept_creates_pending_proposal_without_auto_creation(self):
        q_generic = Question.objects.create(
            activity=self.activity,
            position=1,
            text='Question trop vague ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='Notion',
        )
        q_uncertain = Question.objects.create(
            activity=self.activity,
            position=2,
            text='Question proche de BFS ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='Parcours large',
        )
        before_count = Concept.objects.count()
        res_generic = associate_question_concepts(q_generic)
        res_uncertain = associate_question_concepts(q_uncertain)

        self.assertEqual(Concept.objects.count(), before_count)
        self.assertFalse(res_generic[0].resolved)
        self.assertEqual(res_generic[0].status, 'unknown')
        self.assertEqual(q_generic.concept_links.count(), 0)
        self.assertEqual(ConceptProposal.objects.get(question=q_generic).status, ConceptProposal.Status.PENDING)

        self.assertFalse(res_uncertain[0].resolved)
        self.assertEqual(res_uncertain[0].status, 'uncertain')
        self.assertEqual(q_uncertain.concept_links.count(), 0)
        prop_uncertain = ConceptProposal.objects.get(question=q_uncertain)
        self.assertEqual(prop_uncertain.status, ConceptProposal.Status.PENDING)
        # Idempotence : pas de doublon de proposition
        associate_question_concepts(q_uncertain)
        self.assertEqual(ConceptProposal.objects.filter(question=q_uncertain).count(), 1)

    def test_concurrent_concept_creation_recovers_from_integrity_error(self):
        existing = Concept.objects.create(code='tri-rapide', nom='Tri rapide')
        with patch.object(Concept.objects, 'get_or_create', side_effect=IntegrityError('duplicate key')):
            # Simule le cas où un autre thread vient juste d'insérer 'tri-rapide'
            with patch.object(Concept.objects, 'filter') as mock_filter:
                mock_filter.return_value.first.return_value = None
                concept, created = _get_or_create_concept_safe('tri-rapide', 'Tri rapide')
        self.assertEqual(concept, existing)
        self.assertFalse(created)

    def test_ambiguous_concept_is_flagged_and_not_linked_as_reliable(self):
        q = Question.objects.create(
            activity=self.activity,
            position=1,
            text='Question ambiguë sur les parcours ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='Parcours',
        )
        results = associate_question_concepts(q)
        self.assertEqual(len(results), 1)
        self.assertFalse(results[0].resolved)
        self.assertEqual(results[0].status, 'ambiguous')
        self.assertEqual(results[0].confidence, QuestionConcept.MappingConfidence.LOW)
        self.assertEqual(set(results[0].ambiguous_candidates), {'parcours-en-largeur', 'parcours-en-profondeur'})
        self.assertEqual(q.concept_links.count(), 0)
        proposal = ConceptProposal.objects.get(question=q)
        self.assertEqual(proposal.reason_type, ConceptProposal.ReasonType.AMBIGUOUS)
        self.assertEqual(proposal.status, ConceptProposal.Status.PENDING)

    def test_proposal_approval_and_rejection_workflows(self):
        q_unknown = Question.objects.create(
            activity=self.activity,
            position=1,
            text='Question vague à préciser ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='Notion',
        )
        q_ambiguous = Question.objects.create(
            activity=self.activity,
            position=2,
            text='Question sur Parcours ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='Parcours',
        )
        associate_question_concepts(q_unknown)
        associate_question_concepts(q_ambiguous)

        unknown_prop = ConceptProposal.objects.get(question=q_unknown)
        ambiguous_prop = ConceptProposal.objects.get(question=q_ambiguous)

        # Une proposition ambiguë ne peut pas être automatiquement transformée en nouveau concept
        with self.assertRaises(ValidationError):
            approve_proposal_create_concept(ambiguous_prop)

        # Rattachement manuel à un concept existant
        approve_proposal_with_existing_concept(ambiguous_prop, self.bfs)
        ambiguous_prop.refresh_from_db()
        self.assertEqual(ambiguous_prop.status, ConceptProposal.Status.APPROVED)
        self.assertEqual(ambiguous_prop.resolved_concept, self.bfs)
        self.assertTrue(QuestionConcept.objects.filter(question=q_ambiguous, concept=self.bfs).exists())

        # Création d'un nouveau concept pour une proposition inconnue
        link = approve_proposal_create_concept(
            unknown_prop,
            code='tri-par-tas',
            nom='Tri par tas',
            description='Algorithme de tri basé sur un tas binaire.',
        )
        unknown_prop.refresh_from_db()
        self.assertEqual(unknown_prop.status, ConceptProposal.Status.APPROVED)
        self.assertEqual(link.concept.code, 'tri-par-tas')
        self.assertEqual(link.source, QuestionConcept.Source.MANUAL)

        # Rejet d'une proposition
        q_rej = Question.objects.create(
            activity=self.activity,
            position=3,
            text='Question hors sujet ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='Divers',
        )
        associate_question_concepts(q_rej)
        rej_prop = ConceptProposal.objects.get(question=q_rej)
        reject_proposal(rej_prop)
        rej_prop.refresh_from_db()
        self.assertEqual(rej_prop.status, ConceptProposal.Status.REJECTED)
        self.assertEqual(q_rej.concept_links.count(), 0)

    def test_seed_concepts_command_is_idempotent_and_supports_json(self):
        Concept.objects.all().delete()
        call_command('seed_concepts')
        self.assertEqual(Concept.objects.count(), 5)
        call_command('seed_concepts')
        self.assertEqual(Concept.objects.count(), 5)

        extra = [{'code': 'tri-topologique', 'nom': 'Tri topologique', 'description': 'Ordre linéaire d\'un DAG.'}]
        with tempfile.TemporaryDirectory() as tmpdir:
            json_path = Path(tmpdir) / 'concepts.json'
            json_path.write_text(json.dumps(extra), encoding='utf-8')
            call_command('seed_concepts', file=str(json_path))
        self.assertTrue(Concept.objects.filter(code='tri-topologique').exists())

    def test_link_question_to_concept_is_idempotent(self):
        q = Question.objects.create(
            activity=self.activity,
            position=1,
            text='Question test idempotence ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='Parcours en largeur',
        )
        link1 = link_question_to_concept(q, self.bfs, QuestionConcept.MappingConfidence.LOW, QuestionConcept.Source.LLM)
        link2 = link_question_to_concept(q, self.bfs, QuestionConcept.MappingConfidence.HIGH, QuestionConcept.Source.MANUAL)
        self.assertEqual(link1.id, link2.id)
        self.assertEqual(q.concept_links.count(), 1)
        self.assertEqual(link2.mapping_confidence, QuestionConcept.MappingConfidence.HIGH)

    def test_quiz_generation_associates_question_with_catalog_on_persist(self):
        req = GenerationRequest.objects.create(
            owner=self.user,
            kind=GenerationRequest.Kind.QUIZ,
            query='Parcours en largeur',
            scope={'document_ids': ['doc_1']},
            params={'num_questions': 1, 'question_type': 'single', 'mode': 'general'},
        )
        llm_payload = {
            'title': 'Quiz BFS',
            'questions': [
                {
                    'text': 'Comment explore le BFS un graphe connexe ?',
                    'type': 'single',
                    'concept': 'BFS',
                    'difficulty': 'easy',
                    'explanation': 'Le BFS explore niveau par niveau à l’aide d’une file.',
                    'used_sources': [1],
                    'choices': [
                        {'text': 'Niveau par niveau', 'is_correct': True},
                        {'text': 'En profondeur uniquement', 'is_correct': False},
                        {'text': 'Aléatoirement', 'is_correct': False},
                    ],
                }
            ],
        }
        generate_quiz(req, llm=_FakeLLM(llm_payload), retriever=_FakeRetriever())
        question = req.quiz_activity.questions.get()
        link = question.concept_links.get()
        self.assertEqual(link.concept, self.bfs)
        self.assertEqual(link.mapping_confidence, QuestionConcept.MappingConfidence.HIGH)
        self.assertEqual(link.source, QuestionConcept.Source.LLM)

        # Association d'un deuxième concept existant sur la même question
        file_concept = Concept.objects.create(code='file-fifo', nom='File FIFO')
        link_question_to_concept(question, file_concept, QuestionConcept.MappingConfidence.MEDIUM, QuestionConcept.Source.MANUAL)
        self.assertEqual(QuestionConcept.objects.filter(question=question).count(), 2)

    def test_quiz_generation_survives_concept_mapping_error(self):
        req = GenerationRequest.objects.create(
            owner=self.user,
            kind=GenerationRequest.Kind.QUIZ,
            query='Parcours en largeur',
            scope={'document_ids': ['doc_1']},
            params={'num_questions': 1, 'question_type': 'single', 'mode': 'general'},
        )
        llm_payload = {
            'title': 'Quiz BFS tolérant aux pannes',
            'questions': [
                {
                    'text': 'Quelle structure est utilisée par le parcours en largeur ?',
                    'type': 'single',
                    'concept': 'BFS',
                    'difficulty': 'easy',
                    'explanation': 'Une file FIFO permet de traiter les sommets par niveau.',
                    'used_sources': [1],
                    'choices': [
                        {'text': 'Une file FIFO', 'is_correct': True},
                        {'text': 'Une pile LIFO', 'is_correct': False},
                        {'text': 'Un tas binaire', 'is_correct': False},
                    ],
                }
            ],
        }
        with patch(
            'apps.B_GENERATION.generation.services.profile.CLearnerSink.map_question_concepts',
            side_effect=RuntimeError('Erreur C1 simulée'),
        ):
            generate_quiz(req, llm=_FakeLLM(llm_payload), retriever=_FakeRetriever())

        req.refresh_from_db()
        self.assertEqual(req.status, GenerationRequest.Status.SUCCEEDED)
        self.assertEqual(req.quiz_activity.questions.count(), 1)
        self.assertEqual(QuestionConcept.objects.filter(question=req.quiz_activity.questions.get()).count(), 0)

    def test_close_distinct_concepts_and_too_general_candidate(self):
        Concept.objects.create(code='complexite-algorithmique', nom='Complexité algorithmique')
        q_general = Question.objects.create(
            activity=self.activity,
            position=1,
            text='Question générale sur algorithmique ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='Algorithmique',
        )
        res = associate_question_concepts(q_general)
        self.assertFalse(res[0].resolved)
        self.assertEqual(q_general.concept_links.count(), 0)
        self.assertEqual(ConceptProposal.objects.get(question=q_general).status, ConceptProposal.Status.PENDING)

    def test_two_candidates_with_close_similarity_scores_create_ambiguous_proposal(self):
        Concept.objects.create(code='algorithme-de-tri-rapide-1', nom='Algorithme de tri alpha')
        Concept.objects.create(code='algorithme-de-tri-rapide-2', nom='Algorithme de tri beta')
        q = Question.objects.create(
            activity=self.activity,
            position=1,
            text='Question sur un algorithme de tri ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='Algorithme de tri gam',
        )
        res = associate_question_concepts(q)
        self.assertFalse(res[0].resolved)
        self.assertEqual(res[0].status, 'ambiguous')
        self.assertEqual(q.concept_links.count(), 0)
        prop = ConceptProposal.objects.get(question=q)
        self.assertEqual(prop.reason_type, ConceptProposal.ReasonType.AMBIGUOUS)
        self.assertEqual(prop.status, ConceptProposal.Status.PENDING)

    def test_single_word_valid_new_concept_and_meaningless_candidate(self):
        q_valid = Question.objects.create(
            activity=self.activity,
            position=1,
            text='Comment fonctionne Dijkstra ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='Dijkstra',
        )
        res_valid = associate_question_concepts(q_valid)
        self.assertTrue(res_valid[0].resolved)
        self.assertTrue(res_valid[0].auto_created)
        self.assertEqual(q_valid.concepts.get().code, 'dijkstra')

        for idx, bad_label in enumerate(('xyz123', 'bcdfg', 'aaaa'), start=2):
            q_bad = Question.objects.create(
                activity=self.activity,
                position=idx,
                text=f'Question invalide {idx} ?',
                question_type=Question.QuestionType.SINGLE,
                concept_label=bad_label,
            )
            res_bad = associate_question_concepts(q_bad)
            self.assertFalse(res_bad[0].resolved)
            self.assertEqual(res_bad[0].status, 'unknown')
            self.assertEqual(q_bad.concept_links.count(), 0)
            self.assertEqual(ConceptProposal.objects.get(question=q_bad).status, ConceptProposal.Status.PENDING)

    def test_bfs_and_breadth_first_search_resolve_to_same_concept(self):
        q_bfs = Question.objects.create(
            activity=self.activity,
            position=1,
            text='Question BFS ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='BFS',
        )
        q_full = Question.objects.create(
            activity=self.activity,
            position=2,
            text='Question Breadth First Search ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='Breadth First Search',
        )
        before_count = Concept.objects.count()
        associate_question_concepts(q_bfs)
        associate_question_concepts(q_full)
        self.assertEqual(Concept.objects.count(), before_count)
        self.assertEqual(q_bfs.concepts.get(), self.bfs)
        self.assertEqual(q_full.concepts.get(), self.bfs)

    def test_already_processed_proposal_cannot_be_reprocessed(self):
        q = Question.objects.create(
            activity=self.activity,
            position=1,
            text='Question générique ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='Notion',
        )
        associate_question_concepts(q)
        prop = ConceptProposal.objects.get(question=q)
        approve_proposal_create_concept(prop, code='pile-lifo', nom='Pile LIFO')

        with self.assertRaises(ValidationError):
            approve_proposal_with_existing_concept(prop, self.bfs)
        with self.assertRaises(ValidationError):
            approve_proposal_create_concept(prop, code='autre-pile', nom='Autre pile')
        with self.assertRaises(ValidationError):
            reject_proposal(prop)


class ConcurrentConceptPostgreSQLTests(TransactionTestCase):
    """Vérifie la protection contre les créations concurrentes sur PostgreSQL."""

    @unittest.skipUnless(connection.vendor == 'postgresql', 'Test de concurrence PostgreSQL uniquement')
    def test_two_concurrent_creations_do_not_duplicate_concept(self):
        User = get_user_model()
        user = User.objects.create_user(username='pg_concurrent_user', password='secret')
        activity = QuizActivity.objects.create(owner=user, title='Quiz Concurrence', course_key='doc_pg')
        q1 = Question.objects.create(
            activity=activity,
            position=1,
            text='Q1 Kruskal ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='Algorithme de Kruskal',
        )
        q2 = Question.objects.create(
            activity=activity,
            position=2,
            text='Q2 Kruskal ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='algorithme de kruskal',
        )

        barrier = threading.Barrier(2)
        errors = []

        def worker(question):
            try:
                barrier.wait(timeout=5)
                associate_question_concepts(question)
            except Exception as exc:
                errors.append(exc)
            finally:
                connections.close_all()

        t1 = threading.Thread(target=worker, args=(q1,))
        t2 = threading.Thread(target=worker, args=(q2,))
        t1.start()
        t2.start()
        t1.join(timeout=10)
        t2.join(timeout=10)

        self.assertEqual(errors, [])
        self.assertEqual(Concept.objects.filter(code='algorithme-de-kruskal').count(), 1)
        self.assertEqual(q1.concepts.get().code, 'algorithme-de-kruskal')
        self.assertEqual(q2.concepts.get().code, 'algorithme-de-kruskal')
