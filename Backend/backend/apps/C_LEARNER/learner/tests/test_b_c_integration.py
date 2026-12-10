"""Tests d'intégration réels B <-> C couvrant les 9 scénarios de la partie B3."""
import json
from datetime import datetime, timezone as dt_timezone
from unittest import mock

from django.contrib.auth import get_user_model
from django.test import TestCase

from apps.B_GENERATION.generation.contracts import RetrievalResult, RetrievedPassage
from apps.B_GENERATION.generation.models import GenerationRequest
from apps.B_GENERATION.generation.services.llm_client import LLMResponse
from apps.B_GENERATION.generation.services.profile import get_profile_provider, get_profile_sink
from apps.B_GENERATION.quizzes.models import Question, QuizActivity, QuizAttempt
from apps.B_GENERATION.quizzes.services.grading import submit_attempt
from apps.B_GENERATION.quizzes.services.quiz_generator import generate_quiz
from apps.C_LEARNER.learner.models import (
    Concept,
    ConceptProposal,
    LearningObservation,
    QuestionConcept,
)
from apps.C_LEARNER.learner.services.observations import record_activity
from apps.C_LEARNER.learner.services.profile_provider import CProfileProvider


class _DocRetriever:
    def __init__(self, doc_id='doc-1'):
        self.doc_id = doc_id
        self.queries = []

    def search(self, owner, query, scope, top_k=5):
        self.queries.append(query)
        return RetrievalResult('ok', [
            RetrievedPassage(
                passage_ref=f'{self.doc_id}-p1',
                text=(
                    'Le parcours en largeur (BFS) utilise une file FIFO. '
                    'Le parcours en profondeur (DFS) utilise une pile LIFO ou la récursivité. '
                ) * 3,
                page_start=1,
                chapter='Graphes',
                document_id=self.doc_id,
            )
        ])


class _FixedQuizLLM:
    model_name = 'integration-llm'

    def __init__(self, concept_label='Parcours en largeur'):
        self.concept_label = concept_label
        self.prompts = []

    def generate(self, system_prompt, user_prompt):
        self.prompts.append(user_prompt)
        return LLMResponse(
            text=json.dumps({
                'title': 'QCM Graphes',
                'questions': [
                    {
                        'text': 'Quelle structure de données utilise le parcours en largeur ?',
                        'type': 'single',
                        'format': 'single-qcm',
                        'concept': self.concept_label,
                        'difficulty': 'medium',
                        'explanation': 'Le parcours en largeur (BFS) utilise une file FIFO [S1].',
                        'used_sources': [1],
                        'choices': [
                            {'text': 'Une file (FIFO)', 'is_correct': True},
                            {'text': 'Une pile (LIFO)', 'is_correct': False},
                            {'text': 'Un arbre binaire', 'is_correct': False},
                            {'text': 'Une table de hachage', 'is_correct': False},
                        ],
                    }
                ],
            }),
            model='integration-llm',
        )


class BidirectionalBAndCIntegrationTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.student1 = User.objects.create_user(
            username='stu1@example.com', email='stu1@example.com', password='Password123!',
        )
        self.student2 = User.objects.create_user(
            username='stu2@example.com', email='stu2@example.com', password='Password123!',
        )
        self.bfs = Concept.objects.create(
            code='parcours-en-largeur', nom='Parcours en largeur', aliases=['BFS'],
        )
        self.dfs = Concept.objects.create(
            code='parcours-en-profondeur', nom='Parcours en profondeur', aliases=['DFS'],
        )

    def _generate_single_question_quiz(self, user, doc_id='doc-1', concept_label='Parcours en largeur'):
        req = GenerationRequest.objects.create(
            owner=user,
            kind=GenerationRequest.Kind.QUIZ,
            query='Graphes',
            scope={'document_ids': [doc_id]},
            params={'num_questions': 1},
        )
        retriever = _DocRetriever(doc_id=doc_id)
        llm = _FixedQuizLLM(concept_label=concept_label)
        generate_quiz(req, llm=llm, retriever=retriever)
        req.refresh_from_db()
        return req.quiz_activity, retriever, llm

    def test_scenario_1_question_generation_creates_question_concept_link(self):
        activity, _, _ = self._generate_single_question_quiz(self.student1, concept_label='BFS')
        q = activity.questions.first()
        links = QuestionConcept.objects.filter(question=q)
        self.assertEqual(links.count(), 1)
        self.assertEqual(links.first().concept, self.bfs)
        self.assertEqual(links.first().mapping_confidence, QuestionConcept.MappingConfidence.HIGH)
        self.assertEqual(links.first().source, QuestionConcept.Source.LLM)

    def test_scenario_2_ambiguous_concept_creates_proposal_without_duplicate(self):
        before_count = Concept.objects.count()
        activity, _, _ = self._generate_single_question_quiz(self.student1, concept_label='Parcours')
        q = activity.questions.first()
        self.assertEqual(Concept.objects.count(), before_count)
        self.assertEqual(QuestionConcept.objects.filter(question=q).count(), 0)
        proposal = ConceptProposal.objects.get(question=q)
        self.assertEqual(proposal.reason_type, ConceptProposal.ReasonType.AMBIGUOUS)
        self.assertEqual(proposal.status, ConceptProposal.Status.PENDING)
        self.assertEqual(
            sorted(proposal.ambiguous_candidates),
            ['parcours-en-largeur', 'parcours-en-profondeur'],
        )

    def test_scenario_3_and_4_submission_records_observation_and_is_idempotent(self):
        activity, _, _ = self._generate_single_question_quiz(self.student1, doc_id='doc-algo')
        q = activity.questions.first()
        correct_choice = q.choices.filter(is_correct=True).first()

        result = submit_attempt(activity, self.student1, [{'question_id': q.id, 'choice_ids': [correct_choice.id]}])
        self.assertEqual(result['score'], 100.0)

        obs_qs = LearningObservation.objects.filter(student=self.student1, question=q)
        self.assertEqual(obs_qs.count(), 1)
        obs = obs_qs.first()
        self.assertEqual(obs.concept, self.bfs)
        self.assertEqual(obs.document_id, 'doc-algo')
        self.assertTrue(obs.is_correct)
        self.assertTrue(obs.is_valid)
        self.assertEqual(float(obs.points_obtained), 1.0)
        self.assertEqual(float(obs.points_max), 1.0)
        self.assertEqual(obs.mapping_confidence, QuestionConcept.MappingConfidence.HIGH)

        # Idempotence : renvoyer exactement le même payload ne crée aucun doublon
        replay_payload = {
            'user_id': str(self.student1.pk),
            'activity_id': str(activity.id),
            'attempt_id': result['attempt_id'],
            'completed_at': result['completed_at'],
            'document_id': 'doc-algo',
            'answers': result['answers'],
        }
        replay = record_activity(replay_payload)
        self.assertEqual(replay['recorded'], 0)
        self.assertEqual(replay['skipped'], 1)
        self.assertEqual(obs_qs.count(), 1)

    def test_scenario_5_profile_updates_and_guides_adaptive_generation(self):
        provider = get_profile_provider()
        self.assertIsInstance(provider, CProfileProvider)

        # 1re tentative ratée
        activity1, _, _ = self._generate_single_question_quiz(self.student1, doc_id='doc-adapt')
        self.assertEqual(activity1.mode, QuizActivity.Mode.INITIAL)
        q1 = activity1.questions.first()
        wrong = q1.choices.filter(is_correct=False).first()
        submit_attempt(activity1, self.student1, [{'question_id': q1.id, 'choice_ids': [wrong.id]}])

        profile = provider.get_profile(self.student1, 'doc-adapt')
        self.assertFalse(profile.is_first_time)
        self.assertEqual(profile.overall_level, 'beginner')
        self.assertEqual([w.concept for w in profile.weak_concepts], ['Parcours en largeur'])
        self.assertEqual(profile.recent_mistakes[0].concept, 'Parcours en largeur')

        # 2e génération : B passe en mode adaptive et injecte le concept faible dans retriever + prompt
        activity2, retriever2, llm2 = self._generate_single_question_quiz(self.student1, doc_id='doc-adapt')
        self.assertEqual(activity2.mode, QuizActivity.Mode.ADAPTIVE)
        self.assertEqual(activity2.difficulty, 'easy')
        self.assertIn('Parcours en largeur', retriever2.queries[1])
        self.assertIn('CONCEPT_FAIBLE: Parcours en largeur', llm2.prompts[0])
        self.assertIn('MODE: adaptive', llm2.prompts[0])

    def test_scenario_6_and_7_student_and_course_isolation(self):
        # Student 1 échoue dans doc-a, Student 2 réussit dans doc-a
        act1, _, _ = self._generate_single_question_quiz(self.student1, doc_id='doc-a')
        q1 = act1.questions.first()
        submit_attempt(act1, self.student1, [{'question_id': q1.id, 'choice_ids': [q1.choices.filter(is_correct=False).first().id]}])

        act2, _, _ = self._generate_single_question_quiz(self.student2, doc_id='doc-a')
        q2 = act2.questions.first()
        submit_attempt(act2, self.student2, [{'question_id': q2.id, 'choice_ids': [q2.choices.filter(is_correct=True).first().id]}])

        # Student 1 réussit dans doc-b (cours différent)
        act1b, _, _ = self._generate_single_question_quiz(self.student1, doc_id='doc-b', concept_label='DFS')
        q1b = act1b.questions.first()
        submit_attempt(act1b, self.student1, [{'question_id': q1b.id, 'choice_ids': [q1b.choices.filter(is_correct=True).first().id]}])

        provider = get_profile_provider()
        p1_a = provider.get_profile(self.student1, 'doc-a')
        p2_a = provider.get_profile(self.student2, 'doc-a')
        p1_b = provider.get_profile(self.student1, 'doc-b')

        self.assertEqual(p1_a.overall_mastery, 0.0)
        self.assertEqual(p2_a.overall_mastery, 1.0)
        self.assertEqual(p1_b.overall_mastery, 1.0)
        self.assertEqual(p1_b.known_concepts, ['Parcours en profondeur'])

    def test_scenario_8_cold_start_without_history(self):
        provider = get_profile_provider()
        p = provider.get_profile(self.student2, 'doc-never-seen')
        self.assertTrue(p.is_first_time)
        self.assertIsNone(p.overall_mastery)
        self.assertIsNone(p.overall_level)
        self.assertEqual(p.weak_concepts, [])
        self.assertEqual(p.known_concepts, [])

        activity, _, llm = self._generate_single_question_quiz(self.student2, doc_id='doc-never-seen')
        self.assertEqual(activity.mode, QuizActivity.Mode.INITIAL)
        self.assertIn('MODE: initial', llm.prompts[0])

    def test_scenario_9_low_confidence_observation_excluded_from_mastery(self):
        activity = QuizActivity.objects.create(
            owner=self.student1, title='Q', course_key='doc-low', status=QuizActivity.Status.PUBLISHED,
        )
        question = Question.objects.create(
            activity=activity, position=1, text='Q?', explanation='E', concept_label='BFS',
        )
        QuestionConcept.objects.create(
            question=question,
            concept=self.bfs,
            mapping_confidence=QuestionConcept.MappingConfidence.LOW,
            source=QuestionConcept.Source.LLM,
        )
        attempt = QuizAttempt.objects.create(
            activity=activity, owner=self.student1, attempt_number=1, status=QuizAttempt.Status.CORRECTED,
        )
        summary = record_activity({
            'user_id': str(self.student1.pk),
            'activity_id': str(activity.id),
            'attempt_id': str(attempt.id),
            'completed_at': datetime(2026, 12, 10, 12, 0, tzinfo=dt_timezone.utc).isoformat(),
            'document_id': 'doc-low',
            'answers': [{'question_id': str(question.id), 'concept_id': 'parcours-en-largeur', 'is_correct': False}],
        })
        self.assertEqual(summary['recorded'], 1)
        obs = LearningObservation.objects.get(student=self.student1, attempt_id=attempt.id)
        self.assertFalse(obs.is_valid)
        self.assertEqual(obs.mapping_confidence, QuestionConcept.MappingConfidence.LOW)

        # Observation low exclue du calcul -> reste en démarrage à froid (pas comptée comme 0%)
        p = get_profile_provider().get_profile(self.student1, 'doc-low')
        self.assertTrue(p.is_first_time)
        self.assertIsNone(p.overall_mastery)
        self.assertEqual(p.weak_concepts, [])

    def test_sink_failure_does_not_break_quiz_grading(self):
        activity, _, _ = self._generate_single_question_quiz(self.student1, doc_id='doc-err')
        q = activity.questions.first()
        correct = q.choices.filter(is_correct=True).first()
        with mock.patch.object(get_profile_sink().__class__, 'record_activity', side_effect=RuntimeError('C down')):
            res = submit_attempt(activity, self.student1, [{'question_id': q.id, 'choice_ids': [correct.id]}])
            self.assertEqual(res['score'], 100.0)
