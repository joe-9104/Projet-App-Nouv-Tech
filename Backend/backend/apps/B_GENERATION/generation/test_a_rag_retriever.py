"""Tests de l'adaptateur System A : utilisent le VRAI code d'indexation et de recherche de A
(avec un encodeur de test a la place de sentence-transformers). Ignores si System A n'est pas present."""
import re
import unittest
import zlib
from io import StringIO
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

try:
    from apps.A_RAG.documents import rag_indexing
    from apps.A_RAG.documents.models import (
        Document, DocumentFigure, ExtractedDocument, FigurePassageAssociation,
    )
    A_AVAILABLE = True
except Exception:  # System A absent ou ancienne version (sans RAG)
    A_AVAILABLE = False

from .services.a_rag_retriever import ARagRetriever

RETRIEVER_PATH = 'apps.B_GENERATION.generation.services.a_rag_retriever.ARagRetriever'


class StubEncoder:
    """Encodeur de test deterministe : vecteur de mots (384 dimensions), normalise."""

    def encode(self, texts):
        vectors = []
        for text in texts:
            vec = [0.0] * 384
            for word in re.findall(r'\w+', text.lower()):
                vec[zlib.crc32(word.encode()) % 384] += 1.0
            norm = sum(x * x for x in vec) ** 0.5 or 1.0
            vectors.append([x / norm for x in vec])
        return vectors


COURSE = [
    (0, 'Parcours en largeur', 'Le parcours en largeur explore le graphe niveau par niveau avec une file. '
        'Il donne les plus courts chemins en nombre aretes depuis le sommet source. '
        'Sa complexite est lineaire en la taille du graphe avec des listes adjacence, et il sert aussi '
        'a calculer la distance de chaque sommet au sommet de depart dans un graphe non pondere.'),
    (1, 'Algorithme de Dijkstra', 'Dijkstra calcule les plus courts chemins avec des poids positifs grace a une file de priorite. '
        'Il ne fonctionne pas avec des poids negatifs. A chaque etape il choisit le sommet non traite '
        'de distance minimale puis relache les aretes sortantes de ce sommet pour ameliorer les distances.'),
    (2, 'Photosynthese', 'La photosynthese convertit la lumiere en energie chimique dans les chloroplastes des plantes. '
        'Elle produit du glucose et du dioxygene a partir du dioxyde de carbone et de leau, grace a la chlorophylle '
        'qui absorbe surtout la lumiere rouge et bleue.'),
]


def make_document(owner, indexed=True, name='cours.pdf'):
    doc = Document.objects.create(original_filename=name, file_data=b'%PDF', owner=owner)
    pages = [
        {'page_index': page, 'blocks': [
            {'type': 'title', 'content': title},
            {'type': 'paragraph', 'content': text, 'block_id': f'blk_{page}_1'},
        ]}
        for page, title, text in COURSE
    ]
    extracted = ExtractedDocument.objects.create(document=doc, extraction_metadata={}, normalized_content={'pages': pages})
    if indexed:
        rag_indexing.DocumentIndexingService(encoder=StubEncoder()).index_document(extracted)
    return doc, extracted


@unittest.skipUnless(A_AVAILABLE, 'System A (RAG) non present dans ce projet')
class ARagRetrieverTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user('etu', password='pw')
        self.doc, self.extracted = make_document(self.user)
        self.retriever = ARagRetriever(rag_indexing.DocumentSearchService(encoder=StubEncoder()))

    def scope(self, **extra):
        return {'document_ids': [str(self.doc.id)], **extra}

    def test_returns_relevant_passages_in_b_format(self):
        res = self.retriever.search(self.user, 'parcours en largeur avec une file', self.scope(), top_k=3)
        self.assertEqual(res.status, 'ok')
        first = res.passages[0]
        self.assertEqual(first.chapter, 'Parcours en largeur')
        self.assertTrue(first.passage_ref.startswith('chk_'))
        self.assertEqual(first.document_id, str(self.doc.id))
        self.assertEqual((first.page_start, first.page_end), (0, 0))
        self.assertGreater(first.score, 0.2)
        self.assertIn('file', first.text)
        scores = [p.score for p in res.passages]
        self.assertEqual(scores, sorted(scores, reverse=True))

    def test_without_document_ids_searches_all_indexed_documents_of_the_student(self):
        other_user = get_user_model().objects.create_user('autre', password='pw')
        make_document(other_user, name='autre.pdf')
        make_document(self.user, indexed=False, name='non_indexe.pdf')
        res = self.retriever.search(self.user, 'plus courts chemins', {}, top_k=5)
        self.assertEqual(res.status, 'ok')
        self.assertEqual({p.document_id for p in res.passages}, {str(self.doc.id)})

    def test_foreign_or_invalid_documents_are_ignored(self):
        stranger = get_user_model().objects.create_user('etranger', password='pw')
        foreign, _ = make_document(stranger, name='prive.pdf')
        res = self.retriever.search(self.user, 'parcours en largeur', {'document_ids': [str(foreign.id), 'pas-un-uuid']})
        self.assertEqual(res.status, 'empty')
        self.assertEqual(res.passages, [])

    def test_statuses_map_to_b_statuses(self):
        unindexed, _ = make_document(self.user, indexed=False, name='x.pdf')
        res = self.retriever.search(self.user, 'parcours', {'document_ids': [str(unindexed.id)]})
        self.assertEqual(res.status, 'empty')  # not_indexed
        res = self.retriever.search(self.user, 'zzzz qqqq wwww', self.scope())
        self.assertEqual(res.status, 'insufficient')  # insufficient_results (sous le seuil de pertinence)

    def test_page_range_filters_passages(self):
        res = self.retriever.search(self.user, 'plus courts chemins', self.scope(page_range={'start': 1, 'end': 1}), top_k=5)
        self.assertEqual({p.page_start for p in res.passages}, {1})
        res = self.retriever.search(self.user, 'parcours en largeur file niveau', self.scope(pages=[0, 0]), top_k=5)
        self.assertEqual({p.page_start for p in res.passages}, {0})

    def test_figures_are_attached_to_passages(self):
        figure = DocumentFigure.objects.create(
            extracted_document=self.extracted, page_index=0, storage_path='x.png', mime_type='image/png',
            caption='Exemple de parcours en largeur', source_block_id='blk_0_1', reference_id='fig-1',
        )
        FigurePassageAssociation.objects.create(
            figure=figure, extracted_document=self.extracted, passage_block_id='blk_0_1', page_index=0,
            confidence='high',
        )
        res = self.retriever.search(self.user, 'parcours en largeur', self.scope(), top_k=1)
        passage = res.passages[0]
        self.assertEqual(passage.figure_refs, [str(figure.id)])
        self.assertIn('Figure p. 0 : Exemple de parcours en largeur', passage.text)

    def test_search_service_failure_becomes_error_status(self):
        class Broken:
            def search(self, *a, **k):
                raise rag_indexing.IndexingError('modele indisponible')

        res = ARagRetriever(Broken()).search(self.user, 'x', self.scope())
        self.assertEqual(res.status, 'error')
        self.assertIn('modele indisponible', res.message)


@unittest.skipUnless(A_AVAILABLE, 'System A (RAG) non present dans ce projet')
@override_settings(GENERATION_LLM_PROVIDER='fake', GENERATION_RETRIEVER=RETRIEVER_PATH)
class EndToEndWithSystemATests(TestCase):
    """Parcours complet : documents de A -> contexte -> QCM -> reponses -> QCM adaptatif."""

    def setUp(self):
        self.user = get_user_model().objects.create_user('etu', password='pw')
        self.doc, _ = make_document(self.user)
        self.client = APIClient()
        self.client.force_authenticate(self.user)
        patcher = mock.patch.object(rag_indexing, 'get_embedding_encoder', lambda: StubEncoder())
        patcher.start()
        self.addCleanup(patcher.stop)

    def test_summary_and_quiz_use_real_passages(self):
        res = self.client.post('/api/generation/requests/', {
            'kind': 'summary', 'query': 'parcours en largeur', 'scope': {'document_ids': [str(self.doc.id)]},
        }, format='json')
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(res.data['status'], 'succeeded')
        source = res.data['content']['sources'][0]
        self.assertTrue(source['passage_ref'].startswith('chk_'))
        self.assertEqual(source['document_id'], str(self.doc.id))
        self.assertEqual(source['chapter'], 'Parcours en largeur')

    def test_course_history_follows_the_document(self):
        scope = {'document_ids': [str(self.doc.id)]}
        payload = {'query': 'parcours en largeur', 'scope': scope, 'num_questions': 2}
        first = self.client.post('/api/quizzes/generate/', payload, format='json')
        self.assertEqual(first.status_code, 201, first.content)
        self.assertEqual(first.data['mode'], 'initial')
        quiz = first.data['quiz']
        self.assertEqual(quiz['course_key'], str(self.doc.id))
        from apps.B_GENERATION.quizzes.models import QuizActivity
        activity = QuizActivity.objects.get(pk=quiz['id'])
        wrong = [{'question_id': q.id, 'choice_ids': [q.choices.filter(is_correct=False).first().id]}
                 for q in activity.questions.all()]
        sub = self.client.post(f"/api/quizzes/{quiz['id']}/submit/", {'answers': wrong}, format='json')
        self.assertEqual(sub.status_code, 201, sub.content)

        second = self.client.post('/api/quizzes/generate/', payload, format='json')
        self.assertEqual(second.data['mode'], 'adaptive')
        self.assertTrue(second.data['profile_used']['weak_concepts'])
        # un autre cours (autre document) repart de zero : premiere fois
        other, _ = make_document(self.user, name='autre.pdf')
        third = self.client.post('/api/quizzes/generate/', {**payload, 'scope': {'document_ids': [str(other.id)]}}, format='json')
        self.assertEqual(third.data['mode'], 'initial')

    def test_unindexed_course_gives_clear_status(self):
        empty, _ = make_document(self.user, indexed=False, name='vide.pdf')
        res = self.client.post('/api/quizzes/generate/', {
            'query': 'x', 'scope': {'document_ids': [str(empty.id)]},
        }, format='json')
        self.assertEqual(res.data['status'], 'insufficient_context')
        self.assertEqual(res.data['retrieval_status'], 'empty')
        self.assertIsNone(res.data['quiz'])


LIGHT_PATH = 'apps.B_GENERATION.generation.services.a_rag_retriever.ARagLightRetriever'


@unittest.skipUnless(A_AVAILABLE, 'System A (RAG) non present dans ce projet')
@override_settings(GENERATION_LLM_PROVIDER='fake', GENERATION_RETRIEVER=LIGHT_PATH)
class DemoCourseTests(TestCase):
    """Parcours local sans torch : seed_demo_course + ARagLightRetriever, avec le vrai code de System A."""

    def setUp(self):
        self.user = get_user_model().objects.create_user('etu', password='pw')
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def seed(self, **kw):
        out = StringIO()
        call_command('seed_demo_course', stdout=out, **kw)
        return out.getvalue()

    def test_seed_creates_indexed_document_and_is_idempotent(self):
        output = self.seed(username='etu')
        doc = Document.objects.get(owner=self.user)
        self.assertEqual(doc.chunks.count(), 5)
        self.assertIn(str(doc.id), output)
        self.seed(username='etu')
        self.assertEqual(Document.objects.filter(owner=self.user).count(), 1)
        self.assertEqual(doc.chunks.count(), 5)

    def test_seed_without_user_explains(self):
        from django.core.management.base import CommandError
        get_user_model().objects.all().delete()
        with self.assertRaises(CommandError):
            self.seed()

    def test_full_journey_on_demo_course(self):
        self.seed(username='etu')
        doc = Document.objects.get(owner=self.user)
        scope = {'document_ids': [str(doc.id)]}
        res = self.client.post('/api/generation/requests/', {'kind': 'explanation', 'query': 'parcours en largeur', 'scope': scope}, format='json')
        self.assertEqual(res.data['status'], 'succeeded', res.data)
        chapters = {s['chapter'] for s in res.data['content']['sources']}
        self.assertIn('Chapitre 3 - Parcours en largeur', chapters)
        first = self.client.post('/api/quizzes/generate/', {'query': 'les graphes', 'scope': scope, 'num_questions': 2}, format='json')
        self.assertEqual((first.data['status'], first.data['mode']), ('succeeded', 'initial'))
        self.assertEqual(first.data['quiz']['course_key'], str(doc.id))
        from apps.B_GENERATION.quizzes.models import QuizActivity
        activity = QuizActivity.objects.get(pk=first.data['quiz']['id'])
        wrong = [{'question_id': q.id, 'choice_ids': [q.choices.filter(is_correct=False).first().id]} for q in activity.questions.all()]
        self.assertEqual(self.client.post(f"/api/quizzes/{activity.id}/submit/", {'answers': wrong}, format='json').status_code, 201)
        second = self.client.post('/api/quizzes/generate/', {'query': 'les graphes', 'scope': scope, 'num_questions': 2}, format='json')
        self.assertEqual((second.data['status'], second.data['mode']), ('succeeded', 'adaptive'))

    def test_another_student_cannot_use_my_course(self):
        self.seed(username='etu')
        doc = Document.objects.get(owner=self.user)
        other = APIClient()
        other.force_authenticate(get_user_model().objects.create_user('autre', password='pw'))
        res = other.post('/api/generation/requests/', {'kind': 'summary', 'query': 'graphes', 'scope': {'document_ids': [str(doc.id)]}}, format='json')
        self.assertEqual(res.data['status'], 'insufficient_context')
        self.assertEqual(res.data['retrieval_status'], 'empty')
