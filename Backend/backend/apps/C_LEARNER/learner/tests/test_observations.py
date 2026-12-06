# Propriétaire : C1 (LEARN-02).
from datetime import datetime, timezone as dt_timezone
from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.test import TestCase

from apps.B_GENERATION.quizzes.models import (
    AnswerResult,
    AttemptAnswer,
    Choice,
    Question,
    QuizActivity,
    QuizAttempt,
)
from apps.B_GENERATION.quizzes.services.grading import submit_attempt
from apps.C_LEARNER.learner.contracts import Observation
from apps.C_LEARNER.learner.models import Concept, LearningObservation, QuestionConcept
from apps.C_LEARNER.learner.services.observations import (
    ObservationValidationError,
    get_observations,
    record_activity,
)


class LearningObservationServiceTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.student = User.objects.create_user(username='etu1', password='secret')
        self.other_student = User.objects.create_user(username='etu2', password='secret')

        self.activity = QuizActivity.objects.create(
            owner=self.student,
            title='Quiz Graphes',
            course_key='doc_1',
            status=QuizActivity.Status.PUBLISHED,
        )
        self.other_activity = QuizActivity.objects.create(
            owner=self.student,
            title='Autre Quiz',
            course_key='doc_2',
            status=QuizActivity.Status.PUBLISHED,
        )

        self.q1 = Question.objects.create(
            activity=self.activity,
            position=1,
            text='Quel algorithme explore niveau par niveau ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='Parcours en largeur',
        )
        self.q1_good = Choice.objects.create(question=self.q1, position=1, text='BFS', is_correct=True)
        self.q1_bad = Choice.objects.create(question=self.q1, position=2, text='DFS', is_correct=False)

        self.q2 = Question.objects.create(
            activity=self.activity,
            position=2,
            text='Quelle structure utilise BFS ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='File FIFO',
        )
        self.q_other = Question.objects.create(
            activity=self.other_activity,
            position=1,
            text='Question d\'un autre quiz ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='Dijkstra',
        )

        self.bfs = Concept.objects.create(code='bfs', nom='Parcours en largeur')
        self.fifo = Concept.objects.create(code='file-fifo', nom='File FIFO')
        self.dijkstra = Concept.objects.create(code='dijkstra', nom='Dijkstra')

        QuestionConcept.objects.create(
            question=self.q1,
            concept=self.bfs,
            mapping_confidence=QuestionConcept.MappingConfidence.HIGH,
            source=QuestionConcept.Source.MANUAL,
        )
        QuestionConcept.objects.create(
            question=self.q2,
            concept=self.fifo,
            mapping_confidence=QuestionConcept.MappingConfidence.MEDIUM,
            source=QuestionConcept.Source.LLM,
        )
        QuestionConcept.objects.create(
            question=self.q_other,
            concept=self.dijkstra,
            mapping_confidence=QuestionConcept.MappingConfidence.HIGH,
            source=QuestionConcept.Source.MANUAL,
        )

        self.attempt = QuizAttempt.objects.create(
            activity=self.activity,
            owner=self.student,
            attempt_number=1,
            status=QuizAttempt.Status.CORRECTED,
        )

    def _payload(self, **overrides):
        base = {
            'user_id': str(self.student.pk),
            'activity_id': str(self.activity.id),
            'activity_type': 'QCM',
            'score': 100.0,
            'total_questions': 1,
            'completed_at': '2026-12-05T14:30:00Z',
            'document_id': 'doc_1',
            'attempt_id': str(self.attempt.id),
            'answers': [
                {
                    'question_id': str(self.q1.id),
                    'concept_code': 'bfs',
                    'concept_label': 'Parcours en largeur',
                    'is_correct': True,
                    'points_obtained': 1.0,
                    'points_max': 1.0,
                }
            ],
        }
        base.update(overrides)
        return base

    def test_1_record_valid_observation(self):
        summary = record_activity(self._payload())
        self.assertEqual(summary['recorded'], 1)
        self.assertEqual(summary['skipped'], 0)
        self.assertEqual(summary['rejected'], [])

        obs = LearningObservation.objects.get()
        self.assertEqual(obs.student, self.student)
        self.assertEqual(obs.question, self.q1)
        self.assertEqual(obs.concept, self.bfs)
        self.assertEqual(obs.activity_id, self.activity.id)
        self.assertEqual(obs.attempt_id, self.attempt.id)
        self.assertEqual(obs.document_id, 'doc_1')
        self.assertTrue(obs.is_correct)
        self.assertEqual(obs.points_obtained, Decimal('1.00'))
        self.assertEqual(obs.points_max, Decimal('1.00'))
        self.assertTrue(obs.is_valid)
        self.assertEqual(obs.mapping_confidence, QuestionConcept.MappingConfidence.HIGH)

    def test_2_reject_nonexistent_student(self):
        with self.assertRaises(ObservationValidationError):
            record_activity(self._payload(user_id='999999'))
        self.assertEqual(LearningObservation.objects.count(), 0)

    def test_3_reject_nonexistent_question_without_failing_valid_answers(self):
        payload = self._payload(
            answers=[
                {'question_id': '999999', 'concept_code': 'bfs', 'is_correct': True},
                {'question_id': str(self.q1.id), 'concept_code': 'bfs', 'is_correct': True},
            ]
        )
        summary = record_activity(payload)
        self.assertEqual(summary['recorded'], 1)
        self.assertEqual(len(summary['rejected']), 1)
        self.assertEqual(summary['rejected'][0]['reason'], 'question_not_found')
        self.assertEqual(LearningObservation.objects.count(), 1)

    def test_4_reject_attempt_belonging_to_another_student(self):
        with self.assertRaises(ObservationValidationError):
            record_activity(self._payload(user_id=str(self.other_student.pk)))
        self.assertEqual(LearningObservation.objects.count(), 0)

    def test_5_verify_question_belongs_to_quiz(self):
        payload = self._payload(
            answers=[
                {
                    'question_id': str(self.q_other.id),
                    'concept_code': 'dijkstra',
                    'is_correct': True,
                }
            ]
        )
        summary = record_activity(payload)
        self.assertEqual(summary['recorded'], 0)
        self.assertEqual(summary['rejected'][0]['reason'], 'question_not_in_activity')
        self.assertEqual(LearningObservation.objects.count(), 0)

    def test_6_verify_question_concept_association_and_missing_link(self):
        # Concept existant mais non associé à q1
        summary = record_activity(
            self._payload(
                answers=[
                    {
                        'question_id': str(self.q1.id),
                        'concept_code': 'dijkstra',
                        'is_correct': True,
                    }
                ]
            )
        )
        self.assertEqual(summary['recorded'], 0)
        self.assertEqual(summary['rejected'][0]['reason'], 'unlinked_or_unknown_concept')

        # Question sans aucune association QuestionConcept
        q_unlinked = Question.objects.create(
            activity=self.activity,
            position=3,
            text='Question sans concept lié ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='Inconnu',
        )
        summary_unlinked = record_activity(
            self._payload(
                answers=[
                    {
                        'question_id': str(q_unlinked.id),
                        'concept_code': 'inconnu',
                        'is_correct': False,
                    }
                ]
            )
        )
        self.assertEqual(summary_unlinked['recorded'], 0)
        self.assertEqual(summary_unlinked['rejected'][0]['reason'], 'missing_question_concept_link')
        self.assertEqual(LearningObservation.objects.count(), 0)

    def test_7_exclude_low_confidence_associations(self):
        q_low = Question.objects.create(
            activity=self.activity,
            position=3,
            text='Question à confiance faible ?',
            question_type=Question.QuestionType.SINGLE,
            concept_label='BFS',
        )
        QuestionConcept.objects.create(
            question=q_low,
            concept=self.bfs,
            mapping_confidence=QuestionConcept.MappingConfidence.LOW,
            source=QuestionConcept.Source.LLM,
        )

        record_activity(
            self._payload(
                answers=[
                    {'question_id': str(q_low.id), 'concept_code': 'bfs', 'is_correct': True},
                ]
            )
        )
        obs = LearningObservation.objects.get(question=q_low)
        self.assertFalse(obs.is_valid)
        self.assertEqual(obs.mapping_confidence, QuestionConcept.MappingConfidence.LOW)
        self.assertEqual(get_observations(self.student, 'bfs'), [])

    def test_8_keep_high_and_medium_confidence_observations(self):
        record_activity(
            self._payload(
                answers=[
                    {'question_id': str(self.q1.id), 'concept_code': 'bfs', 'is_correct': True},
                    {'question_id': str(self.q2.id), 'concept_code': 'file-fifo', 'is_correct': False},
                ]
            )
        )
        obs_high = get_observations(self.student, 'bfs')
        obs_medium = get_observations(self.student, 'file-fifo')

        self.assertEqual(len(obs_high), 1)
        self.assertEqual(obs_high[0].mapping_confidence, 'high')
        self.assertTrue(obs_high[0].is_correct)

        self.assertEqual(len(obs_medium), 1)
        self.assertEqual(obs_medium[0].mapping_confidence, 'medium')
        self.assertFalse(obs_medium[0].is_correct)

    def test_9_deduplication_on_duplicate_calls_and_db_constraint(self):
        payload = self._payload()
        first = record_activity(payload)
        second = record_activity(payload)

        self.assertEqual(first['recorded'], 1)
        self.assertEqual(second['recorded'], 0)
        self.assertEqual(second['skipped'], 1)
        self.assertEqual(LearningObservation.objects.count(), 1)

        # Vérification directe de la contrainte UniqueConstraint en base
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                LearningObservation.objects.create(
                    student=self.student,
                    question=self.q1,
                    concept=self.bfs,
                    activity_id=self.activity.id,
                    attempt_id=self.attempt.id,
                    is_correct=True,
                    completed_at=datetime(2026, 12, 5, 14, 30, tzinfo=dt_timezone.utc),
                )

    def test_10_preserve_different_attempts(self):
        attempt2 = QuizAttempt.objects.create(
            activity=self.activity,
            owner=self.student,
            attempt_number=2,
            status=QuizAttempt.Status.CORRECTED,
        )
        record_activity(
            self._payload(
                attempt_id=str(self.attempt.id),
                completed_at='2026-12-05T14:00:00Z',
                answers=[{'question_id': str(self.q1.id), 'concept_code': 'bfs', 'is_correct': False}],
            )
        )
        record_activity(
            self._payload(
                attempt_id=str(attempt2.id),
                completed_at='2026-12-05T15:00:00Z',
                answers=[{'question_id': str(self.q1.id), 'concept_code': 'bfs', 'is_correct': True}],
            )
        )

        self.assertEqual(LearningObservation.objects.count(), 2)
        obs = get_observations(self.student, 'bfs')
        self.assertEqual([o.is_correct for o in obs], [False, True])

    def test_11_isolation_between_students(self):
        other_attempt = QuizAttempt.objects.create(
            activity=self.activity,
            owner=self.other_student,
            attempt_number=1,
            status=QuizAttempt.Status.CORRECTED,
        )
        record_activity(self._payload(answers=[{'question_id': str(self.q1.id), 'concept_code': 'bfs', 'is_correct': True}]))
        record_activity(
            self._payload(
                user_id=str(self.other_student.pk),
                attempt_id=str(other_attempt.id),
                answers=[{'question_id': str(self.q1.id), 'concept_code': 'bfs', 'is_correct': False}],
            )
        )

        obs_1 = get_observations(self.student, 'bfs')
        obs_2 = get_observations(self.other_student, 'bfs')
        self.assertEqual(len(obs_1), 1)
        self.assertTrue(obs_1[0].is_correct)
        self.assertEqual(len(obs_2), 1)
        self.assertFalse(obs_2[0].is_correct)

    def test_12_get_observations_chronological_history(self):
        attempt2 = QuizAttempt.objects.create(
            activity=self.activity,
            owner=self.student,
            attempt_number=2,
            status=QuizAttempt.Status.CORRECTED,
        )
        # Insertion dans le désordre chronologique
        record_activity(
            self._payload(
                attempt_id=str(attempt2.id),
                completed_at='2026-12-05T16:00:00Z',
                answers=[{'question_id': str(self.q1.id), 'concept_code': 'bfs', 'is_correct': True}],
            )
        )
        record_activity(
            self._payload(
                attempt_id=str(self.attempt.id),
                completed_at='2026-12-05T12:00:00Z',
                answers=[{'question_id': str(self.q1.id), 'concept_code': 'bfs', 'is_correct': False}],
            )
        )
        obs = get_observations(self.student, 'bfs')
        self.assertEqual([o.is_correct for o in obs], [False, True])

    def test_13_get_observations_excludes_invalid_observations(self):
        LearningObservation.objects.create(
            student=self.student,
            question=self.q1,
            concept=self.bfs,
            activity_id=self.activity.id,
            attempt_id=self.attempt.id,
            is_correct=True,
            is_valid=False,
            mapping_confidence=QuestionConcept.MappingConfidence.HIGH,
            completed_at=datetime(2026, 12, 5, 14, 0, tzinfo=dt_timezone.utc),
        )
        self.assertEqual(get_observations(self.student, 'bfs'), [])

    def test_14_get_observations_returns_contracts_observation_instances(self):
        record_activity(self._payload())
        observations = get_observations(self.student, 'bfs')
        self.assertEqual(len(observations), 1)
        obs = observations[0]
        self.assertIsInstance(obs, Observation)
        self.assertEqual(obs.concept_code, 'bfs')
        self.assertTrue(obs.is_correct)
        self.assertTrue(obs.is_valid)
        self.assertEqual(obs.mapping_confidence, 'high')

    def test_15_question_with_multiple_concepts(self):
        QuestionConcept.objects.create(
            question=self.q1,
            concept=self.fifo,
            mapping_confidence=QuestionConcept.MappingConfidence.MEDIUM,
            source=QuestionConcept.Source.MANUAL,
        )
        # B envoie concept_id='bfs' pour q1, les deux concepts liés à q1 doivent être enregistrés
        summary = record_activity(
            self._payload(
                answers=[
                    {
                        'question_id': str(self.q1.id),
                        'concept_id': 'bfs',
                        'is_correct': True,
                    }
                ]
            )
        )
        self.assertEqual(summary['recorded'], 2)
        self.assertEqual(len(get_observations(self.student, 'bfs')), 1)
        self.assertEqual(len(get_observations(self.student, 'file-fifo')), 1)

    def test_reject_malformed_payload_and_grading_mismatch(self):
        with self.assertRaises(ObservationValidationError):
            record_activity({'user_id': str(self.student.pk)})

        with self.assertRaises(ObservationValidationError):
            record_activity(self._payload(completed_at='not-a-date'))

        ans = AttemptAnswer.objects.create(attempt=self.attempt, question=self.q1)
        AnswerResult.objects.create(answer=ans, is_correct=False, points_awarded=Decimal('0'))

        # Payload prétend is_correct=True alors que B a corrigé False
        summary = record_activity(
            self._payload(
                answers=[
                    {
                        'question_id': str(self.q1.id),
                        'concept_code': 'bfs',
                        'is_correct': True,
                        'points_obtained': 1.0,
                    }
                ]
            )
        )
        self.assertEqual(summary['recorded'], 0)
        self.assertEqual(summary['rejected'][0]['reason'], 'result_mismatch_with_attempt')

    def test_end_to_end_b_submit_attempt_to_c1_and_c2_and_fault_tolerance(self):
        Choice.objects.create(question=self.q2, position=1, text='File', is_correct=True)
        Choice.objects.create(question=self.q2, position=2, text='Pile', is_correct=False)

        # Le chemin complet B (submit_attempt) -> CLearnerSink -> record_activity -> LearningObservation -> get_observations
        result = submit_attempt(
            self.activity,
            self.student,
            [
                {'question_id': self.q1.id, 'choice_ids': [self.q1_good.id]},
                {'question_id': self.q2.id, 'choice_ids': [self.q2.choices.get(is_correct=False).id]},
            ],
        )
        self.assertEqual(result['points'], 1.0)
        self.assertEqual(LearningObservation.objects.count(), 2)

        obs_bfs = get_observations(self.student, 'bfs')
        obs_fifo = get_observations(self.student, 'file-fifo')
        self.assertEqual(len(obs_bfs), 1)
        self.assertTrue(obs_bfs[0].is_correct)
        self.assertEqual(len(obs_fifo), 1)
        self.assertFalse(obs_fifo[0].is_correct)

        # Tolérance aux pannes : une erreur dans C1 ne doit pas casser la réponse de B
        with patch(
            'apps.C_LEARNER.learner.services.observations.record_activity',
            side_effect=RuntimeError('Panne C1 simulée'),
        ):
            res_fault = submit_attempt(
                self.activity,
                self.student,
                [{'question_id': self.q1.id, 'choice_ids': [self.q1_good.id]}],
            )
        self.assertEqual(res_fault['points'], 1.0)
        self.assertEqual(res_fault['attempt_number'], 3)
