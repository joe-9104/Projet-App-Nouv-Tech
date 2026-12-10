import uuid
from datetime import datetime, timezone as dt_timezone

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.B_GENERATION.generation.models import GenerationRequest
from apps.B_GENERATION.generation.services.profile import get_profile_provider
from apps.B_GENERATION.quizzes.models import Question, QuizActivity, QuizAttempt
from apps.C_LEARNER.learner.models import Concept, ConceptProposal, LearningObservation, QuestionConcept
from apps.C_LEARNER.learner.services.profile_provider import CProfileProvider


class ManagementAndObservationApiTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.student = User.objects.create_user(
            username='student1', email='student1@example.com', password='pass12345', is_staff=False,
        )
        self.other_student = User.objects.create_user(
            username='student2', email='student2@example.com', password='pass12345', is_staff=False,
        )
        self.admin = User.objects.create_user(
            username='admin1', email='admin1@example.com', password='pass12345', is_staff=True,
        )

        self.concept_bfs = Concept.objects.create(
            code='bfs', nom='Parcours en largeur', description='BFS', aliases=['Breadth-First Search'],
        )
        self.concept_dfs = Concept.objects.create(
            code='dfs', nom='Parcours en profondeur', description='DFS', aliases=['Depth-First Search'],
        )

        gen_req = GenerationRequest.objects.create(
            owner=self.student, kind=GenerationRequest.Kind.QUIZ, query='Graphes',
        )
        self.activity = QuizActivity.objects.create(
            owner=self.student,
            generation_request=gen_req,
            title='Quiz Graphes',
            course_key='doc-1',
        )
        self.question = Question.objects.create(
            activity=self.activity,
            position=1,
            text='Quel parcours utilise une file ?',
            explanation='BFS utilise une file FIFO.',
            concept_label='BFS',
        )
        self.attempt = QuizAttempt.objects.create(
            activity=self.activity,
            owner=self.student,
            attempt_number=1,
            status=QuizAttempt.Status.CORRECTED,
        )

    def test_cprofile_provider_is_configured_by_default(self):
        provider = get_profile_provider()
        self.assertIsInstance(provider, CProfileProvider)

    def test_concept_catalog_permissions_and_crud(self):
        client = APIClient()

        # Anonymous rejected
        self.assertEqual(client.get('/api/learning/concepts/').status_code, 403)

        # Student can read/search, cannot create/update/delete
        client.force_authenticate(user=self.student)
        res = client.get('/api/learning/concepts/?search=largeur')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['count'], 1)
        self.assertEqual(len(res.data['results']), 1)
        self.assertEqual(res.data['results'][0]['code'], 'bfs')
        self.assertEqual(res.data['results'][0]['question_count'], 0)

        # Search by alias works too
        alias_res = client.get('/api/learning/concepts/?search=Breadth-First')
        self.assertEqual(alias_res.status_code, 200)
        self.assertEqual(alias_res.data['count'], 1)
        self.assertEqual(alias_res.data['results'][0]['code'], 'bfs')

        self.assertEqual(
            client.post('/api/learning/concepts/', {'code': 'dijkstra', 'nom': 'Dijkstra'}, format='json').status_code,
            403,
        )
        self.assertEqual(
            client.patch(f'/api/learning/concepts/{self.concept_bfs.id}/', {'nom': 'X'}, format='json').status_code,
            403,
        )

        # Admin can create and update
        client.force_authenticate(user=self.admin)
        create_res = client.post(
            '/api/learning/concepts/',
            {'code': 'Dijkstra Algorithm', 'nom': 'Algorithme de Dijkstra', 'aliases': ['Dijkstra']},
            format='json',
        )
        self.assertEqual(create_res.status_code, 201)
        self.assertEqual(create_res.data['code'], 'dijkstra-algorithm')

        # Duplicate code rejected
        dup_res = client.post(
            '/api/learning/concepts/',
            {'code': 'bfs', 'nom': 'Doublon BFS'},
            format='json',
        )
        self.assertEqual(dup_res.status_code, 400)

        patch_res = client.patch(
            f'/api/learning/concepts/{self.concept_bfs.id}/',
            {'description': 'Parcours niveau par niveau'},
            format='json',
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.data['description'], 'Parcours niveau par niveau')

        # Pagination, filtering & ordering
        for i in range(25):
            Concept.objects.create(code=f'extra-{i:02d}', nom=f'Extra Concept {i:02d}')
        page1 = client.get('/api/learning/concepts/?page=1&page_size=10&ordering=-created_at')
        self.assertEqual(page1.status_code, 200)
        self.assertEqual(len(page1.data['results']), 10)
        self.assertIsNotNone(page1.data['next'])
        self.assertIsNone(page1.data['previous'])
        self.assertGreaterEqual(page1.data['count'], 27)

        # Safe delete: blocked with 409 if linked to a question, allowed if unused
        QuestionConcept.objects.create(question=self.question, concept=self.concept_bfs)
        blocked_del = client.delete(f'/api/learning/concepts/{self.concept_bfs.id}/')
        self.assertEqual(blocked_del.status_code, 409)

        unused = Concept.objects.get(code='extra-00')
        ok_del = client.delete(f'/api/learning/concepts/{unused.id}/')
        self.assertEqual(ok_del.status_code, 204)

    def test_proposal_moderation_permissions_and_rules(self):
        unknown_prop = ConceptProposal.objects.create(
            question=self.question,
            candidate_label='Tri rapide',
            normalized_code='tri-rapide',
            reason_type=ConceptProposal.ReasonType.UNKNOWN,
        )
        ambiguous_prop = ConceptProposal.objects.create(
            question=self.question,
            candidate_label='Parcours',
            normalized_code='parcours',
            reason_type=ConceptProposal.ReasonType.AMBIGUOUS,
            ambiguous_candidates=['bfs', 'dfs'],
        )

        client = APIClient()
        client.force_authenticate(user=self.student)
        self.assertEqual(client.get('/api/learning/proposals/').status_code, 403)
        self.assertEqual(client.post(f'/api/learning/proposals/{unknown_prop.id}/reject/').status_code, 403)

        client.force_authenticate(user=self.admin)
        list_res = client.get('/api/learning/proposals/?status=pending')
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(len(list_res.data['proposals']), 2)

        # Ambiguous proposal cannot auto-create a new concept
        bad_create = client.post(
            f'/api/learning/proposals/{ambiguous_prop.id}/create-concept/',
            {},
            format='json',
        )
        self.assertEqual(bad_create.status_code, 400)

        # Ambiguous proposal can be linked to existing concept
        ok_link = client.post(
            f'/api/learning/proposals/{ambiguous_prop.id}/approve-existing/',
            {'concept_id': self.concept_bfs.id, 'mapping_confidence': 'high'},
            format='json',
        )
        self.assertEqual(ok_link.status_code, 200)
        self.assertEqual(ok_link.data['proposal']['status'], 'approved')
        self.assertTrue(QuestionConcept.objects.filter(question=self.question, concept=self.concept_bfs).exists())

        # Unknown proposal can create new concept
        ok_create = client.post(
            f'/api/learning/proposals/{unknown_prop.id}/create-concept/',
            {'nom': 'Tri rapide (Quicksort)'},
            format='json',
        )
        self.assertEqual(ok_create.status_code, 201)
        self.assertTrue(Concept.objects.filter(code='tri-rapide').exists())

        # Already processed proposal cannot be rejected
        re_reject = client.post(f'/api/learning/proposals/{unknown_prop.id}/reject/')
        self.assertEqual(re_reject.status_code, 400)

    def test_question_concept_inspector_permissions_and_update(self):
        link = QuestionConcept.objects.create(
            question=self.question,
            concept=self.concept_bfs,
            mapping_confidence=QuestionConcept.MappingConfidence.LOW,
            source=QuestionConcept.Source.LLM,
        )
        client = APIClient()
        client.force_authenticate(user=self.student)
        self.assertEqual(client.get('/api/learning/question-concepts/').status_code, 403)
        self.assertEqual(
            client.patch(f'/api/learning/question-concepts/{link.id}/', {'mapping_confidence': 'high'}, format='json').status_code,
            403,
        )

        client.force_authenticate(user=self.admin)
        list_res = client.get('/api/learning/question-concepts/?confidence=low')
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(len(list_res.data['question_concepts']), 1)

        patch_res = client.patch(
            f'/api/learning/question-concepts/{link.id}/',
            {'concept_id': self.concept_dfs.id, 'mapping_confidence': 'high'},
            format='json',
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.data['concept']['code'], 'dfs')
        self.assertEqual(patch_res.data['source'], 'manual')
        self.assertEqual(patch_res.data['mapping_confidence'], 'high')

    def test_observation_history_isolation_and_exclusion_reasons(self):
        now = datetime(2026, 12, 10, 12, 0, tzinfo=dt_timezone.utc)
        # Valid high confidence -> usable
        LearningObservation.objects.create(
            student=self.student,
            question=self.question,
            concept=self.concept_bfs,
            activity_id=self.activity.id,
            attempt_id=self.attempt.id,
            document_id='doc-1',
            is_correct=True,
            is_valid=True,
            mapping_confidence=QuestionConcept.MappingConfidence.HIGH,
            completed_at=now,
        )
        # Low confidence -> excluded from C2 mastery
        LearningObservation.objects.create(
            student=self.student,
            question=self.question,
            concept=self.concept_dfs,
            activity_id=self.activity.id,
            attempt_id=self.attempt.id,
            document_id='doc-1',
            is_correct=False,
            is_valid=True,
            mapping_confidence=QuestionConcept.MappingConfidence.LOW,
            completed_at=now,
        )
        # Other student's observation -> must NEVER leak
        LearningObservation.objects.create(
            student=self.other_student,
            question=self.question,
            concept=self.concept_bfs,
            activity_id=self.activity.id,
            attempt_id=uuid.uuid4(),
            document_id='doc-1',
            is_correct=False,
            is_valid=True,
            mapping_confidence=QuestionConcept.MappingConfidence.HIGH,
            completed_at=now,
        )

        client = APIClient()
        client.force_authenticate(user=self.student)
        res = client.get('/api/learning/observations/')
        self.assertEqual(res.status_code, 200)
        obs = res.data['observations']
        self.assertEqual(len(obs), 2)

        by_code = {o['concept_code']: o for o in obs}
        self.assertTrue(by_code['bfs']['used_in_mastery'])
        self.assertEqual(by_code['bfs']['mastery_weight'], 1.0)
        self.assertIsNone(by_code['bfs']['exclusion_reason'])

        self.assertFalse(by_code['dfs']['used_in_mastery'])
        self.assertEqual(by_code['dfs']['mastery_weight'], 0.0)
        self.assertEqual(by_code['dfs']['exclusion_reason'], 'low_mapping_confidence')

        # Filter by concept & attempt
        filtered = client.get(f'/api/learning/observations/?concept=bfs&attempt_id={self.attempt.id}')
        self.assertEqual(filtered.status_code, 200)
        self.assertEqual(len(filtered.data['observations']), 1)

        # Admin rejected observations endpoint
        self.assertEqual(client.get('/api/learning/admin/rejected-observations/').status_code, 403)
        client.force_authenticate(user=self.admin)
        admin_res = client.get('/api/learning/admin/rejected-observations/')
        self.assertEqual(admin_res.status_code, 200)
        self.assertEqual(len(admin_res.data['rejected_observations']), 1)
        self.assertEqual(admin_res.data['rejected_observations'][0]['concept_code'], 'dfs')


import json
from unittest import mock

from apps.B_GENERATION.generation.contracts import RetrievalResult, RetrievedPassage
from apps.B_GENERATION.generation.services.llm_client import LLMResponse
from apps.B_GENERATION.quizzes.services.grading import submit_attempt
from apps.B_GENERATION.quizzes.services.quiz_generator import generate_quiz


class _StubRetriever:
    def search(self, owner, query, scope, top_k=5):
        return RetrievalResult('ok', [
            RetrievedPassage(
                passage_ref='chunk-1',
                text='Le parcours en largeur (BFS) utilise une file FIFO pour explorer un graphe niveau par niveau. ' * 4,
                page_start=1,
                chapter='BFS',
                document_id='doc-graph-1',
            )
        ])


class _StubLLM:
    model_name = 'stub'

    def __init__(self, concept_name='Parcours en largeur'):
        self.concept_name = concept_name
        self.prompts = []

    def generate(self, system_prompt, user_prompt):
        self.prompts.append(user_prompt)
        return LLMResponse(
            text=json.dumps({
                'title': 'QCM Graphes',
                'questions': [
                    {
                        'text': 'Quelle structure utilise le parcours en largeur ?',
                        'type': 'single',
                        'concept': self.concept_name,
                        'format': 'single-qcm',
                        'difficulty': 'medium',
                        'explanation': 'Le parcours en largeur (BFS) explore les sommets niveau par niveau en utilisant une file FIFO.',
                        'used_sources': [1],
                        'choices': [
                            {'text': 'Une file (FIFO)', 'is_correct': True},
                            {'text': 'Une pile (LIFO)', 'is_correct': False},
                            {'text': 'Un tas binaire', 'is_correct': False},
                            {'text': 'Une table de hachage', 'is_correct': False},
                        ],
                    }
                ],
            }),
            model='stub',
        )


class EndToEndBToCToBTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.student = User.objects.create_user(
            username='e2e_student', email='e2e@example.com', password='pass12345',
        )
        self.concept = Concept.objects.create(
            code='parcours-en-largeur',
            nom='Parcours en largeur',
            aliases=['BFS'],
        )

    def test_full_b_to_c_to_b_adaptive_loop_and_error_resilience(self):
        # 1. Cold start generation (1st quiz)
        req1 = GenerationRequest.objects.create(
            owner=self.student,
            kind=GenerationRequest.Kind.QUIZ,
            query='Parcours en largeur',
            scope={'document_ids': ['doc-graph-1']},
            params={'num_questions': 1},
        )
        generate_quiz(req1, llm=_StubLLM(), retriever=_StubRetriever())
        req1.refresh_from_db()
        activity1 = req1.quiz_activity
        self.assertEqual(activity1.mode, QuizActivity.Mode.INITIAL)

        q1 = activity1.questions.first()
        self.assertTrue(QuestionConcept.objects.filter(question=q1, concept=self.concept).exists())

        # 2. Student submits wrong answer -> B grades -> C records observation
        wrong_choice = q1.choices.filter(is_correct=False).first()
        res = submit_attempt(activity1, self.student, [{'question_id': q1.id, 'choice_ids': [wrong_choice.id]}])
        self.assertEqual(res['score'], 0.0)
        self.assertFalse(res['profile_after']['is_first_time'])
        self.assertEqual(len(res['profile_after']['weak_concepts']), 1)
        self.assertEqual(len(res['profile_after']['recent_mistakes']), 1)

        # 3. C APIs reflect the observation
        client = APIClient()
        client.force_authenticate(user=self.student)
        prof = client.get('/api/learning/profile/').data['concepts']
        self.assertEqual(len(prof), 1)
        self.assertEqual(prof[0]['concept_code'], 'parcours-en-largeur')
        self.assertEqual(prof[0]['mastery'], 0.0)

        recs = client.get('/api/learning/recommendations/').data['recommendations']
        self.assertEqual(recs[0]['concept_code'], 'parcours-en-largeur')

        # 4. 2nd quiz uses CProfileProvider -> adaptive mode with weak concept
        llm2 = _StubLLM()
        req2 = GenerationRequest.objects.create(
            owner=self.student,
            kind=GenerationRequest.Kind.QUIZ,
            query='Graphes',
            scope={'document_ids': ['doc-graph-1']},
            params={'num_questions': 1},
        )
        generate_quiz(req2, llm=llm2, retriever=_StubRetriever())
        req2.refresh_from_db()
        self.assertEqual(req2.quiz_activity.mode, QuizActivity.Mode.ADAPTIVE)
        self.assertIn('Parcours en largeur', llm2.prompts[0])

        # 5. Error resilience: failure in C sink does not prevent B grading
        with mock.patch(
            'apps.C_LEARNER.learner.services.observations.record_activity',
            side_effect=RuntimeError('Simulated C failure'),
        ):
            res2 = submit_attempt(activity1, self.student, [{'question_id': q1.id, 'choice_ids': [wrong_choice.id]}])
            self.assertEqual(res2['score'], 0.0)


class AcronymResolutionTests(TestCase):
    def test_mixed_case_label_with_short_acronym_is_reliable(self):
        from apps.C_LEARNER.learner.services.concepts import resolve_concept_candidate

        res = resolve_concept_candidate('Types de données SQL')
        self.assertEqual(res.status, 'new_reliable')
        self.assertEqual(res.normalized_code, 'types-de-donnees-sql')

        res_bfs = resolve_concept_candidate('Algorithme BFS')
        self.assertEqual(res_bfs.status, 'new_reliable')
        self.assertEqual(res_bfs.normalized_code, 'algorithme-bfs')
