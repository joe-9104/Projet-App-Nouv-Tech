import json

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from apps.B_GENERATION.generation.contracts import RetrievalResult, RetrievedPassage
from apps.B_GENERATION.generation.learner_contracts import concept_id_for, course_key_for
from apps.B_GENERATION.generation.models import GenerationRequest
from apps.B_GENERATION.generation.services.llm_client import LLMError, LLMResponse
from apps.B_GENERATION.generation.services.validators import validate_quiz_generation

from .models import AnswerResult, Choice, Question, QuizActivity, QuizAttempt
from .services.grading import SubmissionError, submit_attempt
from .services.history import LocalHistoryProfileProvider
from .services.quiz_generator import generate_quiz, normalize_params

OBSERVATIONS = []


class RecordingSink:
    """Recepteur de test : garde les activites recues (a la place du System C)."""

    def record_activity(self, payload):
        OBSERVATIONS.append(payload)


class BrokenSink:
    def record_activity(self, payload):
        raise RuntimeError('System C indisponible')


class ScriptedLLM:
    model_name = 'scripted'

    def __init__(self, *replies):
        self.replies, self.prompts = list(replies), []

    def generate(self, system, user):
        self.prompts.append(user)
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return LLMResponse(text=reply if isinstance(reply, str) else json.dumps(reply), model='scripted')


class RecordingRetriever:
    def __init__(self):
        self.queries = []

    def search(self, owner, query, scope, top_k=5):
        self.queries.append(query)
        return RetrievalResult('ok', [
            RetrievedPassage(passage_ref=f'ref-{i}', text='contenu du cours ' * 20, page_start=i, chapter=f'Ch {i}')
            for i in range(1, 4)
        ])


def quiz_json(n=2, qtype='single', concepts=('Parcours en largeur', 'Dijkstra')):
    questions = []
    for i in range(n):
        flags = [True, False, False, False] if qtype == 'single' else [True, True, False, False]
        questions.append({
            'text': f'Question numero {i + 1} du quiz de test ?',
            'type': qtype,
            'choices': [{'text': f'Reponse {k} de la question {i + 1}', 'is_correct': f} for k, f in enumerate(flags, 1)],
            'explanation': f'Explication de la question {i + 1} avec la source [S1].',
            'concept': concepts[i % len(concepts)],
            'difficulty': 'medium',
            'used_sources': [1, 2],
        })
    return {'insufficient_context': False, 'title': 'QCM test', 'questions': questions}


def answers_for(activity, correct_for=()):
    """Reponses : juste pour les concepts de `correct_for`, fausses pour les autres."""
    answers = []
    for q in activity.questions.prefetch_related('choices'):
        good = [c.id for c in q.choices.all() if c.is_correct]
        bad = [c.id for c in q.choices.all() if not c.is_correct][:1]
        answers.append({'question_id': q.id, 'choice_ids': good if q.concept_label in correct_for else bad})
    return answers


class Base(TestCase):
    def setUp(self):
        OBSERVATIONS.clear()
        self.user = get_user_model().objects.create_user('etu', password='pw')

    def make_request(self, **kw):
        defaults = dict(owner=self.user, kind='quiz', query='les graphes',
                        params={'num_questions': 2, 'question_type': 'single'})
        defaults.update(kw)
        return GenerationRequest.objects.create(**defaults)


class QuizValidationTests(TestCase):
    def check(self, data, n=2, qtype='single', passages=3):
        return {e['code'] for e in validate_quiz_generation(data, passages, n, qtype)}

    def test_valid_and_insufficient(self):
        self.assertEqual(self.check(quiz_json()), set())
        self.assertEqual(self.check({'insufficient_context': True, 'questions': []}), set())
        self.assertEqual(self.check(None), {'not_json'})
        self.assertEqual(self.check({'questions': []}), {'no_questions'})

    def test_structure_errors(self):
        data = quiz_json()
        self.assertIn('wrong_question_count', self.check(data, n=3))
        data['questions'][0]['choices'][1]['is_correct'] = True
        self.assertIn('single_needs_one_correct', self.check(data))
        data = quiz_json()
        data['questions'][0]['choices'][1]['text'] = data['questions'][0]['choices'][0]['text'].upper()
        self.assertIn('duplicate_choice', self.check(data))
        data = quiz_json()
        data['questions'][1]['text'] = data['questions'][0]['text']
        self.assertIn('duplicate_question', self.check(data))
        data = quiz_json()
        data['questions'][0]['choices'] = data['questions'][0]['choices'][:2]
        self.assertIn('bad_choice_count', self.check(data))
        data = quiz_json()
        data['questions'][0].update(explanation='', concept=' ', used_sources=[9], type='multiple')
        self.assertTrue({'bad_explanation', 'bad_concept', 'bad_source_ref', 'wrong_type'} <= self.check(data))

    def test_multiple_rules(self):
        self.assertEqual(self.check(quiz_json(qtype='multiple'), qtype='multiple'), set())
        data = quiz_json(qtype='multiple')
        for c in data['questions'][0]['choices']:
            c['is_correct'] = True
        self.assertIn('multiple_bad_correct_count', self.check(data, qtype='multiple'))
        for c in data['questions'][0]['choices']:
            c['is_correct'] = False
        self.assertIn('multiple_bad_correct_count', self.check(data, qtype='multiple'))


class FirstTimeTests(Base):
    def test_first_time_generates_directly_without_history(self):
        llm = ScriptedLLM(quiz_json())
        req = self.make_request()
        generate_quiz(req, llm, retriever=RecordingRetriever())
        req.refresh_from_db()
        self.assertEqual(req.status, 'succeeded')
        activity = req.quiz_activity
        self.assertEqual(activity.mode, 'initial')
        self.assertTrue(activity.profile_snapshot['is_first_time'])
        self.assertEqual(activity.course_key, 'default')
        self.assertEqual(activity.questions.count(), 2)
        self.assertEqual(activity.questions.first().choices.filter(is_correct=True).count(), 1)
        self.assertEqual(activity.questions.first().sources.count(), 2)
        self.assertIn('MODE: initial', llm.prompts[0])
        self.assertNotIn('CONCEPT_FAIBLE', llm.prompts[0])

    def test_invalid_then_valid_and_giving_up(self):
        bad = quiz_json()
        bad['questions'][0]['choices'][1]['is_correct'] = True
        llm = ScriptedLLM(bad, quiz_json())
        req = self.make_request()
        generate_quiz(req, llm, retriever=RecordingRetriever())
        req.refresh_from_db()
        self.assertEqual(req.status, 'succeeded')
        self.assertEqual(req.runs.count(), 2)
        self.assertIn('single_needs_one_correct', llm.prompts[1])

        req2 = self.make_request()
        llm2 = ScriptedLLM(bad, bad, quiz_json())
        generate_quiz(req2, llm2, retriever=RecordingRetriever())
        req2.refresh_from_db()
        self.assertEqual(req2.status, 'failed')
        self.assertFalse(QuizActivity.objects.filter(generation_request=req2).exists())

    def test_llm_error_and_insufficient_context(self):
        req = self.make_request()
        generate_quiz(req, ScriptedLLM(LLMError('503'), quiz_json()), retriever=RecordingRetriever())
        req.refresh_from_db()
        self.assertEqual(req.status, 'succeeded')
        req2 = self.make_request()
        generate_quiz(req2, ScriptedLLM({'insufficient_context': True, 'questions': []}), retriever=RecordingRetriever())
        req2.refresh_from_db()
        self.assertEqual(req2.status, 'insufficient_context')
        self.assertFalse(QuizActivity.objects.filter(generation_request=req2).exists())

    def test_params_are_normalized(self):
        self.assertEqual(normalize_params({'num_questions': 99, 'question_type': 'x', 'difficulty': 'x', 'mode': 'x'}),
                         {'num_questions': 20, 'question_type': 'single', 'difficulty': None, 'mode': 'auto',
                          'formats': ['single-qcm']})
        self.assertEqual(normalize_params(None)['num_questions'], 5)

    def test_course_key(self):
        self.assertEqual(course_key_for({}), 'default')
        self.assertEqual(course_key_for({'document_ids': ['b', 'a', 'a']}), 'a,b')


@override_settings(GENERATION_PROFILE_SINK='apps.B_GENERATION.quizzes.test_quiz_flow.RecordingSink')
class AttemptAndProfileTests(Base):
    def new_quiz(self, **kw):
        req = self.make_request(**kw)
        generate_quiz(req, ScriptedLLM(quiz_json()), retriever=RecordingRetriever())
        req.refresh_from_db()
        return req.quiz_activity

    def test_submit_records_detail_and_notifies_c(self):
        activity = self.new_quiz()
        result = submit_attempt(activity, self.user, answers_for(activity, correct_for={'Parcours en largeur'}))
        self.assertEqual((result['points'], result['max_points'], result['score']), (1.0, 2.0, 50.0))
        self.assertEqual(result['attempt_number'], 1)
        results = AnswerResult.objects.order_by('answer__question__position')
        good, wrong = results[0], results[1]
        self.assertTrue(good.is_correct)
        self.assertFalse(wrong.is_correct)
        self.assertEqual(wrong.concept_label, 'Dijkstra')
        self.assertEqual(wrong.difficulty, 'medium')
        self.assertEqual(len(wrong.selected_choice_ids), 1)
        self.assertEqual(len(wrong.expected_choice_ids), 1)
        self.assertEqual(wrong.source_refs, ['ref-1', 'ref-2'])
        self.assertNotEqual(wrong.selected_choice_ids, wrong.expected_choice_ids)
        attempt = QuizAttempt.objects.get()
        self.assertEqual((attempt.status, float(attempt.score)), ('corrected', 1.0))
        # le System C a recu l'activite au format officiel (specification page 19)
        self.assertEqual(len(OBSERVATIONS), 1)
        payload = OBSERVATIONS[0]
        self.assertEqual(payload['activity_id'], str(activity.id))
        self.assertEqual(payload['user_id'], str(self.user.pk))
        self.assertEqual((payload['activity_type'], payload['score'], payload['total_questions']), ('QCM', 50.0, 2))
        self.assertEqual([a['concept_id'] for a in payload['answers']], ['parcours-en-largeur', 'dijkstra'])
        self.assertEqual([a['is_correct'] for a in payload['answers']], [True, False])
        self.assertEqual(payload['answers'][1]['concept_label'], 'Dijkstra')

    @override_settings(GENERATION_PROFILE_SINK='apps.B_GENERATION.quizzes.test_quiz_flow.BrokenSink')
    def test_broken_system_c_does_not_block_grading(self):
        activity = self.new_quiz()
        result = submit_attempt(activity, self.user, answers_for(activity))
        self.assertEqual(result['max_points'], 2.0)
        self.assertEqual(QuizAttempt.objects.get().status, 'corrected')

    def test_attempt_numbers_and_unanswered(self):
        activity = self.new_quiz()
        submit_attempt(activity, self.user, [])
        second = submit_attempt(activity, self.user, answers_for(activity, {'Parcours en largeur', 'Dijkstra'}))
        self.assertEqual(second['attempt_number'], 2)
        self.assertEqual(second['points'], 2.0)
        first_results = AnswerResult.objects.filter(answer__attempt__attempt_number=1)
        self.assertEqual(first_results.count(), 2)
        self.assertFalse(any(r.is_correct for r in first_results))  # sans reponse = faux

    def test_submission_errors(self):
        activity = self.new_quiz()
        q1, q2 = list(activity.questions.all())
        foreign = q2.choices.first().id
        bad_inputs = [
            'pas une liste',
            [{'question_id': 99999, 'choice_ids': []}],
            [{'question_id': q1.id, 'choice_ids': [foreign]}],
            [{'question_id': q1.id, 'choice_ids': []}, {'question_id': q1.id, 'choice_ids': []}],
            [{'question_id': q1.id, 'choice_ids': [c.id for c in q1.choices.all()[:2]]}],  # single : 2 choix
            [{'question_id': q1.id, 'choice_ids': ['abc']}],  # les ids numeriques en texte ("3") sont acceptes, pas le reste
        ]
        for bad in bad_inputs:
            with self.assertRaises(SubmissionError, msg=bad):
                submit_attempt(activity, self.user, bad)
        self.assertEqual(QuizAttempt.objects.count(), 0)

    def test_second_quiz_is_adaptive_and_targets_weaknesses(self):
        # 1re fois : pas d'historique
        profile = LocalHistoryProfileProvider().get_profile(self.user, 'default')
        self.assertTrue(profile.is_first_time)
        # le 1er quiz : bon sur "Parcours en largeur", faux sur "Dijkstra"
        activity = self.new_quiz()
        submit_attempt(activity, self.user, answers_for(activity, {'Parcours en largeur'}))

        profile = LocalHistoryProfileProvider().get_profile(self.user, 'default')
        self.assertFalse(profile.is_first_time)
        self.assertEqual([c.concept for c in profile.weak_concepts], ['Dijkstra'])
        self.assertEqual(profile.overall_level, 'intermediate')
        self.assertEqual(profile.recent_mistakes[0].concept, 'Dijkstra')
        self.assertEqual(sorted(profile.known_concepts), ['Dijkstra', 'Parcours en largeur'])

        # 2e demande sur le meme cours : B demande l'historique et cible la faiblesse
        retriever, llm = RecordingRetriever(), ScriptedLLM(quiz_json(concepts=('Dijkstra',)))
        req = self.make_request()
        generate_quiz(req, llm, retriever=retriever)
        req.refresh_from_db()
        second = req.quiz_activity
        self.assertEqual(second.mode, 'adaptive')
        self.assertEqual([c['concept'] for c in second.profile_snapshot['weak_concepts']], ['Dijkstra'])
        self.assertIn('CONCEPT_FAIBLE: Dijkstra', llm.prompts[0])
        self.assertIn('MODE: adaptive', llm.prompts[0])
        self.assertIn('erreur recente', llm.prompts[0])
        self.assertEqual(retriever.queries, ['les graphes', 'Dijkstra'])  # la demande, puis la faiblesse
        self.assertEqual(second.difficulty, 'medium')  # niveau intermediaire -> medium

    def test_general_mode_ignores_history_and_level_sets_difficulty(self):
        activity = self.new_quiz()
        submit_attempt(activity, self.user, answers_for(activity))  # tout faux -> debutant
        profile = LocalHistoryProfileProvider().get_profile(self.user, 'default')
        self.assertEqual(profile.overall_level, 'beginner')
        llm = ScriptedLLM(quiz_json())
        req = self.make_request()
        generate_quiz(req, llm, retriever=RecordingRetriever())
        self.assertEqual(req.quiz_activity.difficulty, 'easy')  # debutant -> facile
        self.assertIn('DIFFICULTE: easy', llm.prompts[0])
        llm2 = ScriptedLLM(quiz_json())
        req2 = self.make_request(params={'num_questions': 2, 'mode': 'general'})
        generate_quiz(req2, llm2, retriever=RecordingRetriever())
        self.assertEqual(req2.quiz_activity.mode, 'initial')
        self.assertNotIn('CONCEPT_FAIBLE', llm2.prompts[0])

    def test_history_is_per_course_and_per_student(self):
        activity = self.new_quiz()
        submit_attempt(activity, self.user, answers_for(activity))
        other_course = LocalHistoryProfileProvider().get_profile(self.user, 'doc-123')
        self.assertTrue(other_course.is_first_time)
        other_user = get_user_model().objects.create_user('autre', password='pw')
        self.assertTrue(LocalHistoryProfileProvider().get_profile(other_user, 'default').is_first_time)

    def test_mastery_is_smoothed_and_improves(self):
        activity = self.new_quiz()
        submit_attempt(activity, self.user, answers_for(activity))  # Dijkstra faux
        weak = LocalHistoryProfileProvider().get_profile(self.user, 'default').weak_concepts
        self.assertEqual({c.concept: c.mastery for c in weak}['Dijkstra'], round(1 / 3, 3))
        for _ in range(3):  # Dijkstra maitrise ensuite
            submit_attempt(activity, self.user, answers_for(activity, {'Parcours en largeur', 'Dijkstra'}))
        profile = LocalHistoryProfileProvider().get_profile(self.user, 'default')
        self.assertNotIn('Dijkstra', [c.concept for c in profile.weak_concepts])


@override_settings(GENERATION_LLM_PROVIDER='fake',
                   GENERATION_RETRIEVER='apps.B_GENERATION.generation.services.retrievers.FakeRetriever')
class QuizApiTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user('etu', password='pw')
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def generate(self, **extra):
        payload = {'query': 'les graphes', 'num_questions': 3, 'question_type': 'single', **extra}
        return self.client.post('/api/quizzes/generate/', payload, format='json')

    def test_requires_authentication(self):
        res = APIClient().post('/api/quizzes/generate/', {'query': 'x'}, format='json')
        self.assertIn(res.status_code, (401, 403))

    def test_full_journey_first_then_adaptive(self):
        # 1) premiere fois : QCM general, sans bonnes reponses visibles
        res = self.generate()
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(res.data['status'], 'succeeded')
        self.assertEqual(res.data['mode'], 'initial')
        self.assertTrue(res.data['profile_used']['is_first_time'])
        quiz = res.data['quiz']
        self.assertEqual(len(quiz['questions']), 3)
        self.assertNotIn('is_correct', json.dumps(quiz))
        self.assertNotIn('explanation', json.dumps(quiz))

        detail = self.client.get(f"/api/quizzes/{quiz['id']}/")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(self.client.get('/api/quizzes/profile/').data['is_first_time'], True)

        # 2) l'etudiant repond (tout faux), B corrige et enregistre
        answers = [{'question_id': q['id'], 'choice_ids': [q['choices'][0]['id']]} for q in quiz['questions']]
        activity = QuizActivity.objects.get(pk=quiz['id'])
        for a, q in zip(answers, activity.questions.order_by('position')):  # choisir une proposition fausse
            a['choice_ids'] = [q.choices.filter(is_correct=False).first().id]
        sub = self.client.post(f"/api/quizzes/{quiz['id']}/submit/", {'answers': answers}, format='json')
        self.assertEqual(sub.status_code, 201, sub.content)
        self.assertEqual(sub.data['score'], 0.0)
        self.assertEqual(len(sub.data['results']), 3)
        self.assertTrue(all(r['correct_choice_ids'] and r['explanation'] for r in sub.data['results']))
        self.assertFalse(sub.data['profile_after']['is_first_time'])
        self.assertEqual(sub.data['profile_after']['overall_level'], 'beginner')

        # 3) l'historique existe : le profil est visible et le QCM suivant est adaptatif
        profile = self.client.get('/api/quizzes/profile/').data
        self.assertFalse(profile['is_first_time'])
        self.assertTrue(profile['weak_concepts'])
        res2 = self.generate()
        self.assertEqual(res2.data['mode'], 'adaptive')
        self.assertTrue(res2.data['profile_used']['weak_concepts'])
        self.assertEqual(res2.data['quiz']['difficulty'], 'easy')
        concepts = {q['concept'] for q in res2.data['quiz']['questions']}
        self.assertTrue(concepts & set(res2.data['profile_used']['weak_concepts']))

        # 4) la liste de mes quiz
        listing = self.client.get('/api/quizzes/').data
        self.assertEqual(len(listing), 2)

    def test_invalid_submission_and_privacy(self):
        quiz = self.generate().data['quiz']
        bad = self.client.post(f"/api/quizzes/{quiz['id']}/submit/", {'answers': [{'question_id': 0, 'choice_ids': []}]}, format='json')
        self.assertEqual(bad.status_code, 400)
        other = APIClient()
        other.force_authenticate(get_user_model().objects.create_user('autre', password='pw'))
        self.assertEqual(other.get(f"/api/quizzes/{quiz['id']}/").status_code, 404)
        self.assertEqual(other.post(f"/api/quizzes/{quiz['id']}/submit/", {'answers': []}, format='json').status_code, 404)

    def test_param_validation_and_forms(self):
        self.assertEqual(self.generate(num_questions=0).status_code, 400)
        self.assertEqual(self.generate(question_type='x').status_code, 400)
        html = self.client.get('/api/quizzes/generate/', HTTP_ACCEPT='text/html').content.decode()
        self.assertIn('name="num_questions"', html)
        form = self.client.post('/api/quizzes/generate/', {'query': 'les graphes', 'num_questions': 2,
                                                            'question_type': 'multiple', 'difficulty': '', 'mode': 'auto', 'scope': ''})
        self.assertEqual(form.status_code, 201, form.content)
        self.assertEqual(form.data['status'], 'succeeded')

    def test_multiple_choice_journey(self):
        res = self.generate(question_type='multiple', difficulty='hard')
        quiz = res.data['quiz']
        self.assertEqual(quiz['difficulty'], 'hard')
        activity = QuizActivity.objects.get(pk=quiz['id'])
        answers = [{'question_id': q.id, 'choice_ids': [c.id for c in q.choices.filter(is_correct=True)]} for q in activity.questions.all()]
        sub = self.client.post(f"/api/quizzes/{quiz['id']}/submit/", {'answers': answers}, format='json')
        self.assertEqual(sub.data['score'], 100.0)
        self.assertEqual(sub.data['profile_after']['overall_level'], 'advanced')


PAYLOAD_TIME = __import__('re').compile(r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$')


def assert_official_payload(testcase, p):
    """Memes regles que le schema Zod du frontend (types/system-b-to-c.ts)."""
    for key in ('user_id', 'activity_id', 'document_id'):
        testcase.assertIsInstance(p[key], str)
        testcase.assertTrue(p[key])
    testcase.assertEqual(p['activity_type'], 'QCM')
    testcase.assertTrue(0 <= p['score'] <= 100)
    testcase.assertIsInstance(p['total_questions'], int)
    testcase.assertGreaterEqual(p['total_questions'], 1)
    testcase.assertRegex(p['completed_at'], PAYLOAD_TIME)
    testcase.assertGreaterEqual(len(p['answers']), 1)
    testcase.assertLessEqual(len(p['answers']), p['total_questions'])
    for a in p['answers']:
        testcase.assertTrue(a['question_id'] and isinstance(a['question_id'], str))
        testcase.assertTrue(a['concept_id'] and isinstance(a['concept_id'], str))
        testcase.assertIsInstance(a['is_correct'], bool)
        testcase.assertTrue(a['points_max'] > 0)
        testcase.assertTrue(0 <= a['points_obtained'] <= a['points_max'])


@override_settings(GENERATION_LLM_PROVIDER='fake',
                   GENERATION_RETRIEVER='apps.B_GENERATION.generation.services.retrievers.FakeRetriever',
                   GENERATION_PROFILE_SINK='apps.B_GENERATION.quizzes.test_quiz_flow.RecordingSink')
class FrontendContractTests(TestCase):
    """Formats attendus par le frontend (Athenia) et par le contrat officiel B -> C."""

    DOC = '4ab37773-4b8f-42c8-85af-2458d637af46'

    def setUp(self):
        OBSERVATIONS.clear()
        self.user = get_user_model().objects.create_user('etu', password='pw')
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def front_generate(self, **extra):
        payload = {'document_id': self.DOC, 'count': 3, 'difficulty': 'exam', 'types': ['single-qcm'], **extra}
        return self.client.post('/api/quizzes/generate/', payload, format='json')

    def test_concept_ids(self):
        self.assertEqual(concept_id_for('Parcours en largeur'), 'parcours-en-largeur')
        self.assertEqual(concept_id_for('  Définition d\'un graphe '), 'definition-d-un-graphe')
        self.assertEqual(concept_id_for(''), 'concept')

    def test_frontend_generate_request_and_question_shape(self):
        res = self.front_generate(concept_ids=['Parcours en largeur'])
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(res.data['status'], 'succeeded')
        quiz = res.data['quiz']
        self.assertEqual((quiz['difficulty'], quiz['course_key'], quiz['document_id']), ('medium', self.DOC, self.DOC))
        self.assertEqual(len(quiz['questions']), 3)
        q = quiz['questions'][0]
        self.assertEqual(q['prompt'], q['text'])
        self.assertTrue(all(isinstance(o['id'], str) and o['text'] for o in q['options']))
        self.assertEqual(q['conceptId'], concept_id_for(q['concept']))
        self.assertIn('page', q['source'])
        self.assertNotIn('is_correct', json.dumps(quiz))

    def test_frontend_vocabulary_for_difficulty_and_types(self):
        hard = self.front_generate(difficulty='research', types=['multi-select'])
        self.assertEqual(hard.data['quiz']['difficulty'], 'hard')
        # Le format multi-select du frontend a UNE seule bonne reponse (propositions composites I/II/III)
        self.assertEqual({q['type'] for q in hard.data['quiz']['questions']}, {'single'})
        self.assertEqual({q['format'] for q in hard.data['quiz']['questions']}, {'multi-select'})
        self.assertTrue(all(q['context'] for q in hard.data['quiz']['questions']))
        legacy = self.client.post('/api/quizzes/generate/', {'question_type': 'multiple'}, format='json')
        self.assertEqual({q['type'] for q in legacy.data['quiz']['questions']}, {'multiple'})  # format B inchange
        easy = self.front_generate(difficulty='foundational', types=['single-qcm', 'conceptual-derivation'])
        self.assertEqual(easy.data['quiz']['difficulty'], 'easy')
        self.assertEqual({q['type'] for q in easy.data['quiz']['questions']}, {'single'})
        bare = self.client.post('/api/quizzes/generate/', {}, format='json')
        self.assertEqual(bare.status_code, 201, bare.content)  # tout est facultatif

    def test_mixed_formats_time_limit_and_scope_metadata(self):
        res = self.front_generate(
            count=4, difficulty='research', types=['single-qcm', 'conceptual-derivation', 'multi-select'],
            chapter_id='ch2', chapter_label='Chapitre 2', page_start=4, page_end=20,
            course_code='CS 229', document_title='Lecture 08',
        )
        self.assertEqual(res.status_code, 201, res.content)
        quiz = res.data['quiz']
        self.assertEqual(quiz['time_limit_seconds'], 4 * 115)
        self.assertEqual((quiz['difficulty_id'], quiz['course_code'], quiz['chapter_id']), ('research', 'CS 229', 'ch2'))
        self.assertEqual({q['format'] for q in quiz['questions']}, {'single-qcm', 'conceptual-derivation', 'multi-select'})
        activity = QuizActivity.objects.get(pk=quiz['id'])
        self.assertEqual(activity.scope['page_range'], {'start': 4, 'end': 20})
        self.assertEqual([o['label'] for o in quiz['questions'][0]['options']], ['A', 'B', 'C', 'D'])
        bad = self.front_generate(page_start=9, page_end=3)
        self.assertEqual(bad.status_code, 400)

    def test_instant_check_reveals_only_the_checked_question(self):
        quiz = self.front_generate().data['quiz']
        q = quiz['questions'][0]
        right = Question.objects.get(pk=q['id']).choices.get(is_correct=True)
        wrong = Question.objects.get(pk=q['id']).choices.filter(is_correct=False).first()
        url = f"/api/quizzes/{quiz['id']}/questions/{q['id']}/check/"
        ok = self.client.post(url, {'choice_id': str(right.id)}, format='json')
        self.assertEqual((ok.status_code, ok.data['is_correct'], ok.data['correct_id']), (200, True, str(right.id)))
        ko = self.client.post(url, {'choice_ids': [str(wrong.id)]}, format='json')
        self.assertFalse(ko.data['is_correct'])
        self.assertTrue(ko.data['explanation'])
        self.assertEqual(self.client.post(url, {'choice_id': '999999'}, format='json').status_code, 400)
        self.assertEqual(QuizAttempt.objects.count(), 0)  # ne cree aucune tentative
        other = get_user_model().objects.create_user('autre', password='pw')
        stranger = APIClient()
        stranger.force_authenticate(other)
        self.assertEqual(stranger.post(url, {'choice_id': str(right.id)}, format='json').status_code, 404)

    def test_submit_stores_duration_and_flagged_questions(self):
        quiz = self.front_generate().data['quiz']
        ids = [q['id'] for q in quiz['questions']]
        sub = self.client.post(f"/api/quizzes/{quiz['id']}/submit/", {
            'answers': {}, 'duration_seconds': 125, 'flagged_question_ids': [str(ids[1]), '99999'],
        }, format='json')
        self.assertEqual(sub.status_code, 201, sub.content)
        self.assertEqual((sub.data['duration_seconds'], sub.data['flagged_question_ids']), (125, [ids[1]]))
        row = self.client.get('/api/quizzes/history/').data[0]
        self.assertEqual((row['duration_seconds'], row['flagged_question_ids']), (125, [ids[1]]))
        self.assertEqual((row['unanswered_count'], row['incorrect_count'], row['correct_count']), (3, 0, 0))
        detail = self.client.get(f"/api/quizzes/attempts/{row['attempt_id']}/").data
        self.assertTrue(all(r['correct_id'] and r['selected_id'] is None for r in detail['results']))

    def test_submit_with_dictionary_answers_returns_official_payload(self):
        quiz = self.front_generate().data['quiz']
        activity = QuizActivity.objects.get(pk=quiz['id'])
        answers = {str(q.id): str(q.choices.filter(is_correct=True).first().id) for q in activity.questions.all()}
        sub = self.client.post(f"/api/quizzes/{quiz['id']}/submit/", {'answers': answers}, format='json')
        self.assertEqual(sub.status_code, 201, sub.content)
        assert_official_payload(self, sub.data)
        self.assertEqual((sub.data['score'], sub.data['total_questions'], sub.data['document_id']), (100.0, 3, self.DOC))
        self.assertEqual(OBSERVATIONS[0]['activity_id'], quiz['id'])  # le meme contrat part vers System C
        assert_official_payload(self, OBSERVATIONS[0])
        self.assertTrue(sub.data['results'] and sub.data['profile_after'])

    def test_history_attempt_detail_and_results(self):
        quiz = self.front_generate().data['quiz']
        self.assertEqual(self.client.get(f"/api/quizzes/{quiz['id']}/results/").status_code, 404)  # pas encore de tentative
        activity = QuizActivity.objects.get(pk=quiz['id'])
        wrong = {str(q.id): str(q.choices.filter(is_correct=False).first().id) for q in activity.questions.all()}
        sub = self.client.post(f"/api/quizzes/{quiz['id']}/submit/", {'answers': wrong}, format='json').data

        history = self.client.get('/api/quizzes/history/').data
        self.assertEqual(len(history), 1)
        self.assertEqual((history[0]['attempt_id'], history[0]['score'], history[0]['correct_count'], history[0]['total_questions']),
                         (sub['attempt_id'], 0.0, 0, 3))
        self.assertEqual(self.client.get('/api/quizzes/history/', {'document_id': 'autre'}).data, [])

        detail = self.client.get(f"/api/quizzes/attempts/{sub['attempt_id']}/").data
        self.assertEqual(len(detail['results']), 3)
        first = detail['results'][0]
        self.assertFalse(first['is_correct'])
        self.assertTrue(first['correct_choice_ids'] and first['explanation'] and first['options'])
        self.assertEqual(self.client.get(f"/api/quizzes/{quiz['id']}/results/").data['attempt_id'], sub['attempt_id'])

        other = APIClient()
        other.force_authenticate(get_user_model().objects.create_user('autre', password='pw'))
        self.assertEqual(other.get(f"/api/quizzes/attempts/{sub['attempt_id']}/").status_code, 404)
        self.assertEqual(other.get('/api/quizzes/history/').data, [])
