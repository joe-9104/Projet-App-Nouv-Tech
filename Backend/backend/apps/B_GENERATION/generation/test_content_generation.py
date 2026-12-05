import json
from unittest import mock

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from .contracts import RetrievalResult, RetrievedPassage
from .models import GeneratedContent, GenerationRequest, GenerationRun
from .services import llm_client
from .services.content_generator import generate_text_content
from .services.llm_client import AnthropicClient, GeminiClient, LLMError, OllamaClient, OpenAICompatibleClient, load_local_env, LLMResponse, OpenAIClient, get_llm_client
from .services.validators import parse_llm_json, validate_text_generation

Status = GenerationRequest.Status


class ScriptedLLM:
    """LLM de test : renvoie les reponses fournies, dans l'ordre."""

    model_name = 'scripted'

    def __init__(self, *replies):
        self.replies = list(replies)
        self.prompts = []

    def generate(self, system, user):
        self.prompts.append(user)
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return LLMResponse(text=reply if isinstance(reply, str) else json.dumps(reply), model='scripted')


def good(**kw):
    data = {
        'insufficient_context': False,
        'title': 'Titre',
        'body': 'Un resume suffisamment long qui cite [S1] et [S2].',
        'used_sources': [1, 2],
    }
    data.update(kw)
    return data


class FixedRetriever:
    def __init__(self, n=3):
        self.n = n

    def search(self, owner, query, scope, top_k=5):
        return RetrievalResult('ok', [
            RetrievedPassage(passage_ref=f'ref-{i}', text='contenu du cours ' * 20, page_start=i, chapter=f'Ch {i}')
            for i in range(1, self.n + 1)
        ])


@override_settings(GENERATION_RETRIEVER='apps.B_GENERATION.generation.test_content_generation.FixedRetriever')
class GenerateTextTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user('etu', password='pw')
        self.req = GenerationRequest.objects.create(owner=self.user, kind='summary', query='les arbres')

    def test_success_saves_content_and_sources(self):
        llm = ScriptedLLM(good())
        generate_text_content(self.req, llm)
        self.req.refresh_from_db()
        self.assertEqual(self.req.status, Status.SUCCEEDED)
        content = GeneratedContent.objects.get()
        self.assertEqual(content.content_type, 'summary')
        self.assertEqual([p.rank for p in content.sources.order_by('rank')], [1, 2])
        run = self.req.runs.get()
        self.assertEqual(run.status, GenerationRun.Status.SUCCESS)
        self.assertTrue(run.validation.is_valid)
        self.assertIn('[S1]', llm.prompts[0])

    def test_retry_after_invalid_output_includes_feedback(self):
        llm = ScriptedLLM('pas du json', good())
        generate_text_content(self.req, llm)
        self.req.refresh_from_db()
        self.assertEqual(self.req.status, Status.SUCCEEDED)
        first, second = self.req.runs.order_by('attempt_number')
        self.assertEqual(first.status, GenerationRun.Status.INVALID)
        self.assertEqual(first.validation.errors[0]['code'], 'not_json')
        self.assertIn('not_json', llm.prompts[1])

    def test_gives_up_after_max_attempts(self):
        llm = ScriptedLLM('x', 'y', good())  # le 3e ne doit jamais etre utilise
        generate_text_content(self.req, llm)
        self.req.refresh_from_db()
        self.assertEqual(self.req.status, Status.FAILED)
        self.assertEqual(self.req.runs.count(), 2)
        self.assertEqual(len(llm.replies), 1)
        self.assertFalse(GeneratedContent.objects.exists())

    def test_second_call_continues_attempt_numbers(self):
        generate_text_content(self.req, ScriptedLLM('x', 'y'))
        generate_text_content(self.req, ScriptedLLM(good()))
        self.req.refresh_from_db()
        self.assertEqual(self.req.status, Status.SUCCEEDED)
        self.assertEqual(list(self.req.runs.order_by('attempt_number').values_list('attempt_number', flat=True)), [1, 2, 3])

    def test_unknown_source_is_rejected(self):
        llm = ScriptedLLM(good(used_sources=[9]), good(body='Resume assez long qui cite [S7] seulement.'))
        generate_text_content(self.req, llm)
        self.req.refresh_from_db()
        self.assertEqual(self.req.status, Status.FAILED)
        codes = {e['code'] for r in self.req.runs.all() for e in r.validation.errors}
        self.assertIn('bad_source_ref', codes)
        self.assertIn('bad_source_tag', codes)

    def test_llm_reports_insufficient_context(self):
        llm = ScriptedLLM({'insufficient_context': True, 'title': '', 'body': '', 'used_sources': []})
        generate_text_content(self.req, llm)
        self.req.refresh_from_db()
        self.assertEqual(self.req.status, Status.INSUFFICIENT_CONTEXT)
        self.assertFalse(GeneratedContent.objects.exists())

    def test_llm_error_is_retried(self):
        llm = ScriptedLLM(LLMError('reseau coupe'), good())
        generate_text_content(self.req, llm)
        self.req.refresh_from_db()
        self.assertEqual(self.req.status, Status.SUCCEEDED)
        self.assertIn('reseau coupe', self.req.runs.order_by('attempt_number').first().error_message)

    def test_already_succeeded_does_not_call_llm(self):
        generate_text_content(self.req, ScriptedLLM(good()))
        llm = ScriptedLLM()
        generate_text_content(self.req, llm)
        self.assertEqual(llm.prompts, [])

    def test_quiz_kind_is_refused(self):
        self.req.kind = 'quiz'
        with self.assertRaises(ValueError):
            generate_text_content(self.req, ScriptedLLM())


class ContextEnvSettingTests(TestCase):
    def test_context_budget_can_come_from_environment(self):
        from .services.context_builder import _setting
        with mock.patch.dict('os.environ', {'GENERATION_MAX_CONTEXT_CHARS': '6000'}):
            self.assertEqual(_setting('GENERATION_MAX_CONTEXT_CHARS', 12000), 6000)
        with mock.patch.dict('os.environ', {'GENERATION_MAX_CONTEXT_CHARS': 'abc'}):
            self.assertEqual(_setting('GENERATION_MAX_CONTEXT_CHARS', 12000), 12000)
        with mock.patch.dict('os.environ', {}, clear=True):
            self.assertEqual(_setting('GENERATION_MAX_CONTEXT_CHARS', 12000), 12000)


class InsufficientContextTests(TestCase):
    def test_llm_not_called_when_context_empty(self):
        user = get_user_model().objects.create_user('e2', password='pw')
        req = GenerationRequest.objects.create(owner=user, kind='explanation', query='q')

        class Empty:
            def search(self, *a, **k):
                return RetrievalResult('ok', [])

        from .services.context_builder import build_generation_context
        build_generation_context(req, Empty())
        llm = ScriptedLLM()
        generate_text_content(req, llm)
        req.refresh_from_db()
        self.assertEqual(req.status, Status.INSUFFICIENT_CONTEXT)
        self.assertEqual(llm.prompts, [])


class ValidatorTests(TestCase):
    def test_parse_json_with_markdown_fence(self):
        self.assertEqual(parse_llm_json('```json\n{"a": 1}\n```'), {'a': 1})
        self.assertEqual(parse_llm_json('Voici: {"a": 1} fin'), {'a': 1})
        self.assertIsNone(parse_llm_json('rien'))
        self.assertIsNone(parse_llm_json('[1, 2]'))

    def test_valid_and_invalid(self):
        self.assertEqual(validate_text_generation(good(), 3), [])
        self.assertTrue(validate_text_generation(good(body='court'), 3))
        self.assertTrue(validate_text_generation(good(used_sources=[]), 3))
        self.assertTrue(validate_text_generation(good(used_sources=[True]), 3))


class LLMClientTests(TestCase):
    @override_settings(ANTHROPIC_API_KEY='', OPENAI_API_KEY='', GEMINI_API_KEY='', GOOGLE_API_KEY='')
    def test_missing_keys(self):
        with mock.patch.dict('os.environ', {}, clear=True):
            with self.assertRaises(LLMError):
                AnthropicClient()
            with self.assertRaises(LLMError):
                OpenAIClient()
            with self.assertRaises(LLMError):
                GeminiClient()

    def test_default_provider_is_fake_and_unknown_fails(self):
        with mock.patch.dict('os.environ', {}, clear=True):
            self.assertEqual(get_llm_client().model_name, 'fake-llm')
        with mock.patch.dict('os.environ', {'GENERATION_LLM_PROVIDER': 'nope'}):
            with self.assertRaises(LLMError):
                get_llm_client()

    def test_anthropic_request_and_parsing(self):
        with mock.patch.dict('os.environ', {'ANTHROPIC_API_KEY': 'k'}):
            client = AnthropicClient()
        with mock.patch.object(llm_client, '_post_json', return_value={'content': [{'type': 'text', 'text': 'salut'}]}) as post:
            out = client.generate('sys', 'usr')
        self.assertEqual(out.text, 'salut')
        url, headers, payload = post.call_args[0]
        self.assertEqual(headers['x-api-key'], 'k')
        self.assertEqual(payload['system'], 'sys')
        self.assertEqual(payload['messages'], [{'role': 'user', 'content': 'usr'}])

    def test_gemini_request_and_parsing(self):
        with mock.patch.dict('os.environ', {'GEMINI_API_KEY': 'k', 'GENERATION_LLM_MODEL': 'gemini-test'}):
            client = GeminiClient()
        reply = {'candidates': [{'content': {'parts': [{'text': 'sa'}, {'text': 'lut'}]}}]}
        with mock.patch.object(llm_client, '_post_json', return_value=reply) as post:
            out = client.generate('sys', 'usr')
        self.assertEqual(out.text, 'salut')
        url, headers, payload = post.call_args[0]
        self.assertTrue(url.endswith('/gemini-test:generateContent'))
        self.assertEqual(headers['x-goog-api-key'], 'k')
        self.assertEqual(payload['systemInstruction']['parts'][0]['text'], 'sys')
        self.assertEqual(payload['contents'][0]['parts'][0]['text'], 'usr')
        self.assertEqual(payload['generationConfig']['responseMimeType'], 'application/json')

    def test_gemini_blocked_or_empty_response(self):
        with mock.patch.dict('os.environ', {'GEMINI_API_KEY': 'k'}):
            client = GeminiClient()
        with mock.patch.object(llm_client, '_post_json', return_value={'promptFeedback': {'blockReason': 'SAFETY'}}):
            with self.assertRaises(LLMError) as ctx:
                client.generate('s', 'u')
        self.assertIn('SAFETY', str(ctx.exception))

    def test_retry_on_503_then_success(self):
        with mock.patch.dict('os.environ', {'GEMINI_API_KEY': 'k'}):
            client = GeminiClient()
        ok = {'candidates': [{'content': {'parts': [{'text': 'ok'}]}}]}
        with mock.patch.object(llm_client, '_post_json', side_effect=[LLMError('HTTP 503', status=503), ok]) as post, \
                mock.patch.object(llm_client.time, 'sleep') as sleep:
            out = client.generate('s', 'u')
        self.assertEqual(out.text, 'ok')
        self.assertEqual(post.call_count, 2)
        sleep.assert_called_once_with(2)

    def test_retry_gives_up_and_does_not_retry_auth_errors(self):
        with mock.patch.dict('os.environ', {'GEMINI_API_KEY': 'k'}):
            client = GeminiClient()
        with mock.patch.object(llm_client, '_post_json', side_effect=LLMError('HTTP 503', status=503)) as post, \
                mock.patch.object(llm_client.time, 'sleep'):
            with self.assertRaises(LLMError):
                client.generate('s', 'u')
        self.assertEqual(post.call_count, 1 + len(llm_client.RETRY_DELAYS))
        with mock.patch.object(llm_client, '_post_json', side_effect=LLMError('HTTP 403', status=403)) as post, \
                mock.patch.object(llm_client.time, 'sleep') as sleep:
            with self.assertRaises(LLMError):
                client.generate('s', 'u')
        self.assertEqual(post.call_count, 1)
        sleep.assert_not_called()

    def test_ollama_needs_no_key_and_uses_local_server(self):
        with mock.patch.dict('os.environ', {'GENERATION_LLM_MODEL': 'qwen3:8b'}, clear=True):
            client = OllamaClient()
        reply = {'choices': [{'message': {'content': 'salut'}}]}
        with mock.patch.object(llm_client, '_post_json', return_value=reply) as post:
            out = client.generate('sys', 'usr')
        self.assertEqual(out.text, 'salut')
        url, headers, payload = post.call_args[0]
        self.assertEqual(url, 'http://localhost:11434/v1/chat/completions')
        self.assertNotIn('Authorization', headers)
        self.assertEqual(payload['model'], 'qwen3:8b')
        self.assertEqual(payload['messages'][0], {'role': 'system', 'content': 'sys'})
        self.assertEqual(post.call_args[1]['timeout'], 300)

    def test_ollama_default_model_and_provider_selection(self):
        with mock.patch.dict('os.environ', {'GENERATION_LLM_PROVIDER': 'ollama'}, clear=True):
            client = get_llm_client()
        self.assertIsInstance(client, OllamaClient)
        self.assertEqual(client.model_name, 'llama3.2')

    def test_openai_compatible_requires_url_model_and_key(self):
        with mock.patch.dict('os.environ', {}, clear=True):
            with self.assertRaises(LLMError):
                OpenAICompatibleClient()
        env = {'GENERATION_LLM_BASE_URL': 'https://api.example.com/v1/', 'GENERATION_LLM_MODEL': 'm'}
        with mock.patch.dict('os.environ', env, clear=True):
            with self.assertRaises(LLMError):
                OpenAICompatibleClient()  # cle manquante
        with mock.patch.dict('os.environ', {**env, 'GENERATION_LLM_API_KEY': 'k'}, clear=True):
            client = OpenAICompatibleClient()
        reply = {'choices': [{'message': {'content': 'ok'}}]}
        with mock.patch.object(llm_client, '_post_json', return_value=reply) as post:
            client.generate('s', 'u')
        url, headers, payload = post.call_args[0]
        self.assertEqual(url, 'https://api.example.com/v1/chat/completions')
        self.assertEqual(headers['Authorization'], 'Bearer k')

    def test_local_env_file_is_loaded_without_overriding_terminal(self):
        import os
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, '.env.b')
            with open(path, 'w', encoding='utf-8') as f:
                f.write('GEMINI_API_KEY=depuis-fichier\nGENERATION_LLM_PROVIDER=gemini\n')
            with mock.patch.dict('os.environ', {'GENERATION_LLM_PROVIDER': 'openai'}, clear=True):
                self.assertTrue(load_local_env(path))
                self.assertEqual(os.environ['GEMINI_API_KEY'], 'depuis-fichier')
                self.assertEqual(os.environ['GENERATION_LLM_PROVIDER'], 'openai')  # le terminal gagne
            self.assertFalse(load_local_env(os.path.join(tmp, 'absent')))

    def test_provider_selection_gemini(self):
        with mock.patch.dict('os.environ', {'GENERATION_LLM_PROVIDER': 'gemini', 'GEMINI_API_KEY': 'k'}):
            self.assertIsInstance(get_llm_client(), GeminiClient)

    def test_openai_request_and_parsing(self):
        with mock.patch.dict('os.environ', {'OPENAI_API_KEY': 'k'}):
            client = OpenAIClient()
        reply = {'choices': [{'message': {'content': 'salut'}}]}
        with mock.patch.object(llm_client, '_post_json', return_value=reply) as post:
            out = client.generate('sys', 'usr')
        self.assertEqual(out.text, 'salut')
        self.assertEqual(post.call_args[0][1]['Authorization'], 'Bearer k')


@override_settings(GENERATION_LLM_PROVIDER='fake')
class ApiTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user('etu', password='pw')
        self.client = APIClient()

    def test_requires_authentication(self):
        res = self.client.post('/api/generation/requests/', {'kind': 'summary', 'query': 'x'}, format='json')
        self.assertIn(res.status_code, (401, 403))

    def test_create_and_get(self):
        self.client.force_authenticate(self.user)
        res = self.client.post('/api/generation/requests/', {'kind': 'summary', 'query': 'les graphes'}, format='json')
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(res.data['status'], 'succeeded')
        self.assertTrue(res.data['content']['body'])
        self.assertTrue(res.data['content']['sources'])
        got = self.client.get(f"/api/generation/requests/{res.data['id']}/")
        self.assertEqual(got.status_code, 200)
        self.assertEqual(got.data['id'], res.data['id'])

    def test_browser_page_shows_a_form(self):
        self.client.force_authenticate(self.user)
        res = self.client.get('/api/generation/requests/', HTTP_ACCEPT='text/html')
        html = res.content.decode()
        self.assertIn('name="kind"', html)
        self.assertIn('name="query"', html)

    def test_form_post_works_like_json(self):
        self.client.force_authenticate(self.user)
        res = self.client.post('/api/generation/requests/', {'kind': 'summary', 'query': 'les graphes'})
        self.assertEqual(res.status_code, 201, res.content)

    def test_empty_scope_in_form_is_accepted_but_bad_json_is_not(self):
        self.client.force_authenticate(self.user)
        ok = self.client.post('/api/generation/requests/', {'kind': 'summary', 'query': 'x', 'scope': ''})
        self.assertEqual(ok.status_code, 201, ok.content)
        bad = self.client.post('/api/generation/requests/', {'kind': 'summary', 'query': 'x', 'scope': 'pas json'})
        self.assertEqual(bad.status_code, 400)

    def test_validation_and_privacy(self):
        self.client.force_authenticate(self.user)
        bad = self.client.post('/api/generation/requests/', {'kind': 'quiz', 'query': 'x'}, format='json')
        self.assertEqual(bad.status_code, 400)
        res = self.client.post('/api/generation/requests/', {'kind': 'explanation', 'query': 'x'}, format='json')
        other = get_user_model().objects.create_user('autre', password='pw')
        self.client.force_authenticate(other)
        self.assertEqual(self.client.get(f"/api/generation/requests/{res.data['id']}/").status_code, 404)
