from unittest import mock

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.test import TestCase, override_settings

from apps.A_RAG.documents.models import Document

from .contracts import RetrievalResult, RetrievedPassage
from .models import ContextPassage, GenerationContext, GenerationRequest
from .services.context_builder import build_generation_context

RS = GenerationContext.RetrievalStatus


class StubRetriever:
    def __init__(self, result=None, error=None):
        self.result, self.error = result, error

    def search(self, owner, query, scope, top_k=5):
        if self.error:
            raise self.error
        return self.result


def passage(i, text='x' * 300, **kw):
    return RetrievedPassage(passage_ref=f'ref-{i}', text=text, page_start=i, chapter=f'Ch {i}', **kw)


class BuildContextTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user('etu', password='pw')
        self.req = GenerationRequest.objects.create(
            owner=self.user, kind='summary', query='les graphes'
        )

    def test_ok_context_keeps_sources(self):
        res = RetrievalResult('ok', [passage(1), passage(2, page_end=3)])
        ctx = build_generation_context(self.req, StubRetriever(res))
        self.assertEqual(ctx.retrieval_status, RS.OK)
        self.assertEqual(ctx.passages.count(), 2)
        self.assertIn('[S1] (p. 1, Ch 1)', ctx.context_text)
        self.assertIn('[S2] (pp. 2-3, Ch 2)', ctx.context_text)
        self.req.refresh_from_db()
        self.assertEqual(self.req.status, GenerationRequest.Status.PENDING)

    def test_empty_result(self):
        ctx = build_generation_context(self.req, StubRetriever(RetrievalResult('ok', [])))
        self.assertEqual(ctx.retrieval_status, RS.EMPTY)
        self.req.refresh_from_db()
        self.assertEqual(self.req.status, GenerationRequest.Status.INSUFFICIENT_CONTEXT)

    def test_insufficient_when_too_short(self):
        res = RetrievalResult('ok', [passage(1, text='court')])
        ctx = build_generation_context(self.req, StubRetriever(res))
        self.assertEqual(ctx.retrieval_status, RS.INSUFFICIENT)
        self.req.refresh_from_db()
        self.assertEqual(self.req.status, GenerationRequest.Status.INSUFFICIENT_CONTEXT)

    def test_retriever_error_marks_request_failed(self):
        ctx = build_generation_context(self.req, StubRetriever(error=RuntimeError('A down')))
        self.assertEqual(ctx.retrieval_status, RS.ERROR)
        self.req.refresh_from_db()
        self.assertEqual(self.req.status, GenerationRequest.Status.FAILED)

    @override_settings(GENERATION_MAX_CONTEXT_CHARS=500)
    def test_context_size_budget(self):
        res = RetrievalResult('ok', [passage(i) for i in range(1, 6)])
        ctx = build_generation_context(self.req, StubRetriever(res))
        self.assertLess(ctx.passages.count(), 5)
        self.assertGreaterEqual(ctx.passages.count(), 1)

    def test_rebuild_replaces_context(self):
        build_generation_context(self.req, StubRetriever(RetrievalResult('ok', [passage(1)])))
        build_generation_context(self.req, StubRetriever(RetrievalResult('ok', [passage(2)])))
        self.assertEqual(GenerationContext.objects.filter(request=self.req).count(), 1)
        self.assertEqual(ContextPassage.objects.get().passage_ref, 'ref-2')

    def test_known_document_is_linked_unknown_ignored(self):
        doc = Document.objects.create(original_filename='c.pdf', file_data=b'x', owner=self.user)
        res = RetrievalResult('ok', [
            passage(1, document_id=str(doc.id)),
            passage(2, document_id='pas-un-uuid'),
        ])
        ctx = build_generation_context(self.req, StubRetriever(res))
        docs = list(ctx.passages.order_by('rank').values_list('document_id', flat=True))
        self.assertEqual(docs, [doc.id, None])

    def test_default_fake_retriever_works(self):
        ctx = build_generation_context(self.req)
        self.assertEqual(ctx.retrieval_status, RS.OK)

    def test_unique_rank_per_context(self):
        ctx = build_generation_context(self.req, StubRetriever(RetrievalResult('ok', [passage(1)])))
        with self.assertRaises(IntegrityError), transaction.atomic():
            ContextPassage.objects.create(context=ctx, rank=1, passage_ref='dup', text='t')


class MultiQueryContextTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user('mq', password='pw')
        self.req = GenerationRequest.objects.create(owner=self.user, kind='quiz', query='les graphes')

    def retriever(self, by_query):
        class R:
            def __init__(self):
                self.calls = []

            def search(self, owner, query, scope, top_k=5):
                self.calls.append(query)
                return by_query[query]
        return R()

    def test_results_are_merged_without_duplicates_and_capped(self):
        a = RetrievalResult('ok', [passage(1), passage(2), passage(3)])
        b = RetrievalResult('ok', [passage(2), passage(4)])
        r = self.retriever({'les graphes': a, 'Dijkstra': b})
        ctx = build_generation_context(self.req, r, queries=['les graphes', 'Dijkstra'])
        refs = list(ctx.passages.order_by('rank').values_list('passage_ref', flat=True))
        self.assertEqual(refs, ['ref-1', 'ref-2', 'ref-4', 'ref-3'])  # alterne, ref-2 une seule fois
        self.assertEqual(r.calls, ['les graphes', 'Dijkstra'])
        self.assertEqual(ctx.retrieval_status, RS.OK)

    def test_main_query_keeps_working_when_targeted_query_finds_nothing(self):
        main = RetrievalResult('ok', [passage(1), passage(2)])
        targeted = RetrievalResult('insufficient', [])
        r = self.retriever({'les graphes': main, 'Dijkstra': targeted})
        ctx = build_generation_context(self.req, r, queries=['les graphes', 'Dijkstra'])
        self.assertEqual(ctx.retrieval_status, RS.OK)
        self.assertEqual(ctx.passages.count(), 2)

    def test_nothing_found_keeps_main_status(self):
        r = self.retriever({'les graphes': RetrievalResult('insufficient', []), 'Dijkstra': RetrievalResult('empty', [])})
        ctx = build_generation_context(self.req, r, queries=['les graphes', 'Dijkstra'])
        self.assertEqual(ctx.retrieval_status, RS.INSUFFICIENT)


class RetrieverSelectionTests(TestCase):
    def test_default_is_the_fake_retriever(self):
        from .services.retrievers import FakeRetriever, get_retriever
        with mock.patch.dict('os.environ', {}, clear=True):
            self.assertIsInstance(get_retriever(), FakeRetriever)

    def test_environment_variable_selects_the_retriever(self):
        from .services.a_rag_retriever import ARagLightRetriever
        from .services.retrievers import get_retriever
        path = 'apps.B_GENERATION.generation.services.a_rag_retriever.ARagLightRetriever'
        with mock.patch.dict('os.environ', {'GENERATION_RETRIEVER': path}):
            self.assertIsInstance(get_retriever(), ARagLightRetriever)

    def test_settings_win_over_environment(self):
        from .services.retrievers import FakeRetriever, get_retriever
        path = 'apps.B_GENERATION.generation.services.a_rag_retriever.ARagRetriever'
        with mock.patch.dict('os.environ', {'GENERATION_RETRIEVER': path}), override_settings(
                GENERATION_RETRIEVER='apps.B_GENERATION.generation.services.retrievers.FakeRetriever'):
            self.assertIsInstance(get_retriever(), FakeRetriever)


class VerifySystemBCommandTests(TestCase):
    def run_command(self, **kw):
        from io import StringIO
        from django.core.management import call_command
        out = StringIO()
        call_command('verify_system_b', stdout=out, **kw)
        return out.getvalue()

    @override_settings(GENERATION_LLM_PROVIDER='fake')
    def test_full_verification_passes_with_fake_llm_and_cleans_up(self):
        from apps.B_GENERATION.quizzes.models import QuizActivity
        before = (get_user_model().objects.count(), GenerationRequest.objects.count(), QuizActivity.objects.count())
        output = self.run_command(fake=True)
        self.assertIn('0 FAIL', output)
        self.assertIn('[PASS] 12 Contrat officiel B -> C', output)
        self.assertIn('[PASS] 15 Deuxieme QCM : adaptatif', output)
        self.assertIn('[PASS] 19 Confidentialite', output)
        after = (get_user_model().objects.count(), GenerationRequest.objects.count(), QuizActivity.objects.count())
        self.assertEqual(before, after)  # rien ne reste

    @override_settings(GENERATION_LLM_PROVIDER='fake')
    def test_show_prints_quizzes_with_correct_answers_marked(self):
        output = self.run_command(fake=True, show=True, questions=2)
        self.assertIn('--- QCM initial', output)
        self.assertIn('--- QCM adaptive', output)
        self.assertRegex(output, r'\n\s+\* Proposition')

    def test_runs_through_the_real_command_line_entry_point(self):
        import subprocess, sys, os
        from pathlib import Path
        manage = Path(__file__).resolve().parents[3] / 'manage.py'
        self.assertTrue(manage.exists())
        # python manage.py help verify_system_b passe par les memes verifications que l'execution reelle
        proc = subprocess.run([sys.executable, str(manage), 'help', 'verify_system_b'],
                              capture_output=True, text=True, env=os.environ.copy(), timeout=120)
        self.assertEqual(proc.returncode, 0, proc.stderr[-500:])
        self.assertIn('--show', proc.stdout)

    def test_failures_make_the_command_fail(self):
        from django.core.management.base import CommandError
        with mock.patch('apps.B_GENERATION.quizzes.views.generate_quiz', side_effect=lambda r, *a, **k: r):
            with self.assertRaises(CommandError):
                self.run_command(fake=True)


class CLearnerSinkTests(TestCase):
    PAYLOAD = {'activity_id': 'quiz-1', 'answers': []}
    PATH = 'apps.B_GENERATION.generation.services.profile.import_module'

    def sink(self):
        from .services.profile import CLearnerSink
        return CLearnerSink()

    def test_is_the_default_sink(self):
        from .services.profile import CLearnerSink, get_profile_sink
        with mock.patch.dict('os.environ', {}, clear=True):
            self.assertIsInstance(get_profile_sink(), CLearnerSink)

    def test_delegates_to_system_c_when_record_activity_exists(self):
        received = []
        fake = mock.Mock(record_activity=received.append)
        with mock.patch(self.PATH, return_value=fake):
            self.sink().record_activity(self.PAYLOAD)
        self.assertEqual(received, [self.PAYLOAD])

    def test_only_logs_when_system_c_is_absent_or_not_ready(self):
        with mock.patch(self.PATH, side_effect=ImportError):
            self.sink().record_activity(self.PAYLOAD)  # ne leve pas
        with mock.patch(self.PATH, return_value=object()):
            self.sink().record_activity(self.PAYLOAD)  # record_activity absente : ne leve pas

    def test_error_in_system_c_is_not_swallowed_here_but_never_blocks_grading(self):
        fake = mock.Mock(record_activity=mock.Mock(side_effect=RuntimeError('C en panne')))
        with mock.patch(self.PATH, return_value=fake):
            with self.assertRaises(RuntimeError):
                self.sink().record_activity(self.PAYLOAD)  # la correction (grading.py) l'attrape et journalise
