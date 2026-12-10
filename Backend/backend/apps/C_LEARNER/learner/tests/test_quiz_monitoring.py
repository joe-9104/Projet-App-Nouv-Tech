"""Tests des APIs admin /api/learning/admin/quizzes/ et des logs structurés C / C->B."""
import json

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.B_GENERATION.generation.contracts import RetrievalResult, RetrievedPassage
from apps.B_GENERATION.generation.models import GenerationRequest
from apps.B_GENERATION.generation.services.llm_client import LLMResponse
from apps.B_GENERATION.quizzes.services.grading import submit_attempt
from apps.B_GENERATION.quizzes.services.quiz_generator import generate_quiz
from apps.C_LEARNER.learner.models import Concept, QuestionConcept


class _Retriever:
    def search(self, owner, query, scope, top_k=5):
        return RetrievalResult('ok', [
            RetrievedPassage(
                passage_ref='p1',
                text='Le parcours en largeur (BFS) utilise une file FIFO. Le parcours en profondeur utilise une pile. ' * 3,
                page_start=1,
                chapter='Graphes',
                document_id='doc-qm',
            )
        ])


class _TwoQuestionLLM:
    model_name = 'qm-llm'

    def generate(self, system_prompt, user_prompt):
        return LLMResponse(
            text=json.dumps({
                'title': 'Quiz Traçabilité',
                'questions': [
                    {
                        'text': 'Quelle structure utilise BFS ?',
                        'type': 'single',
                        'format': 'single-qcm',
                        'concept': 'BFS',  # Alias de Parcours en largeur
                        'difficulty': 'medium',
                        'explanation': 'BFS utilise une file FIFO [S1].',
                        'used_sources': [1],
                        'choices': [
                            {'text': 'File FIFO', 'is_correct': True},
                            {'text': 'Pile LIFO', 'is_correct': False},
                            {'text': 'Tas', 'is_correct': False},
                            {'text': 'Arbre', 'is_correct': False},
                        ],
                    },
                    {
                        'text': 'Que signifie Parcours ?',
                        'type': 'single',
                        'format': 'single-qcm',
                        'concept': 'Parcours',  # Ambigu entre BFS et DFS
                        'difficulty': 'medium',
                        'explanation': 'Un parcours explore un graphe [S1].',
                        'used_sources': [1],
                        'choices': [
                            {'text': 'Explorer un graphe', 'is_correct': True},
                            {'text': 'Trier un tableau', 'is_correct': False},
                            {'text': 'Hacher une clé', 'is_correct': False},
                            {'text': 'Compresser', 'is_correct': False},
                        ],
                    },
                ],
            }),
            model='qm-llm',
        )


class QuizMonitoringApiAndLogsTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.student = User.objects.create_user(
            username='stu_qm@example.com', email='stu_qm@example.com', password='Password123!',
        )
        self.admin = User.objects.create_user(
            username='adm_qm@example.com',
            email='adm_qm@example.com',
            password='Password123!',
            is_staff=True,
            is_superuser=True,
        )
        self.bfs = Concept.objects.create(
            code='parcours-en-largeur', nom='Parcours en largeur', aliases=['BFS'],
        )
        self.dfs = Concept.objects.create(
            code='parcours-en-profondeur', nom='Parcours en profondeur', aliases=['DFS'],
        )

    def test_permissions_and_monitoring_list_and_detail_with_logs(self):
        req = GenerationRequest.objects.create(
            owner=self.student,
            kind=GenerationRequest.Kind.QUIZ,
            query='Graphes',
            scope={'document_ids': ['doc-qm']},
            params={'num_questions': 2},
        )

        with self.assertLogs('apps.C_LEARNER.learner', level='INFO') as cm:
            generate_quiz(req, llm=_TwoQuestionLLM(), retriever=_Retriever())
            req.refresh_from_db()
            activity = req.quiz_activity
            q1 = activity.questions.get(position=1)
            submit_attempt(
                activity,
                self.student,
                [{'question_id': q1.id, 'choice_ids': [q1.choices.filter(is_correct=True).first().id]}],
            )

        joined_logs = '\n'.join(cm.output)
        self.assertIn('[C->B][PROFILE][START]', joined_logs)
        self.assertIn('[C->B][PROFILE][SUCCESS]', joined_logs)
        self.assertIn('[C][CONCEPT_RESOLUTION][START]', joined_logs)
        self.assertIn('[C][CONCEPT_RESOLUTION][ALIAS_MATCH]', joined_logs)
        self.assertIn('[C][QUESTION_CONCEPT][CREATED]', joined_logs)
        self.assertIn('[C][CONCEPT_PROPOSAL][CREATED]', joined_logs)
        self.assertIn('[C][OBSERVATION][VALIDATION]', joined_logs)
        self.assertIn('[C][OBSERVATIONS][SUMMARY]', joined_logs)

        client = APIClient()
        # Anonymous & student rejected
        self.assertEqual(client.get('/api/learning/admin/quizzes/').status_code, 403)
        self.assertEqual(client.get(f'/api/learning/admin/quizzes/{activity.id}/').status_code, 403)

        client.force_authenticate(user=self.student)
        self.assertEqual(client.get('/api/learning/admin/quizzes/').status_code, 403)
        self.assertEqual(client.get(f'/api/learning/admin/quizzes/{activity.id}/').status_code, 403)

        # Admin list + search + filter
        client.force_authenticate(user=self.admin)
        list_res = client.get('/api/learning/admin/quizzes/?search=stu_qm&status=corrected&course_key=doc-qm')
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(list_res.data['count'], 1)
        row = list_res.data['results'][0]
        self.assertEqual(row['id'], str(activity.id))
        self.assertEqual(row['status'], 'corrected')
        self.assertEqual(row['question_count'], 2)
        self.assertEqual(row['problem_count'], 1)

        # Admin detail: B's exact concept_label preserved alongside C's resolution
        detail_res = client.get(f'/api/learning/admin/quizzes/{activity.id}/')
        self.assertEqual(detail_res.status_code, 200)
        questions = detail_res.data['questions']
        self.assertEqual(len(questions), 2)

        # Q1: B sent 'BFS', C resolved to 'parcours-en-largeur' ('Parcours en largeur')
        self.assertEqual(questions[0]['b_data']['concept_label'], 'BFS')
        self.assertEqual(questions[0]['b_data']['concept_id'], 'bfs')
        self.assertEqual(questions[0]['c_data']['resolution_state'], 'associated')
        self.assertEqual(questions[0]['c_data']['associations'][0]['concept_code'], 'parcours-en-largeur')
        self.assertEqual(questions[0]['c_data']['associations'][0]['concept_name'], 'Parcours en largeur')
        self.assertEqual(questions[0]['c_data']['associations'][0]['mapping_confidence'], QuestionConcept.MappingConfidence.HIGH)

        # Q2: B sent 'Parcours', C marked ambiguous proposal
        self.assertEqual(questions[1]['b_data']['concept_label'], 'Parcours')
        self.assertEqual(questions[1]['c_data']['resolution_state'], 'ambiguous')
        self.assertIn('ambiguous_proposal', questions[1]['problems'])
        self.assertIn('pending_proposal', questions[1]['problems'])
