# Propriétaire : C2. Test de bout en bout avec la base : données C1 -> calculs C2 -> API.
import uuid
from datetime import datetime, timezone as dt_timezone

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.B_GENERATION.quizzes.models import Question, QuizActivity
from apps.C_LEARNER.learner.models import Concept, LearningObservation, QuestionConcept

HIGH = QuestionConcept.MappingConfidence.HIGH
LOW = QuestionConcept.MappingConfidence.LOW


class LearningApiIntegrationTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.student = User.objects.create_user(username='etu1', password='secret')
        self.other = User.objects.create_user(username='etu2', password='secret')
        self.activity = QuizActivity.objects.create(
            owner=self.student, title='Quiz', course_key='doc_1',
            status=QuizActivity.Status.PUBLISHED,
        )
        self.question = Question.objects.create(
            activity=self.activity, position=1, text='Q ?',
            question_type=Question.QuestionType.SINGLE, concept_label='x',
        )
        self.bfs = Concept.objects.create(code='bfs', nom='Parcours en largeur')
        self.fifo = Concept.objects.create(code='file-fifo', nom='File FIFO')
        self.client = APIClient()

    def observe(self, user, concept, correct, confidence=HIGH, valid=True):
        return LearningObservation.objects.create(
            student=user, question=self.question, concept=concept,
            activity_id=uuid.uuid4(), attempt_id=uuid.uuid4(),
            is_correct=correct, is_valid=valid, mapping_confidence=confidence,
            completed_at=datetime(2026, 12, 1, tzinfo=dt_timezone.utc),
        )

    def test_new_student_gets_cold_start(self):
        self.client.force_authenticate(self.student)
        r = self.client.get('/api/learning/recommendations/')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data['recommendations'][0]['action'], 'diagnostic')
        self.assertEqual(self.client.get('/api/learning/profile/').data, {'concepts': []})

    def test_profile_and_recommendations_from_real_observations(self):
        for correct in [True, True, True, True, True, True]:   # bfs : 6/6 -> avancer
            self.observe(self.student, self.bfs, correct)
        for correct in [False, False, True]:                    # fifo : 1/3 -> réviser
            self.observe(self.student, self.fifo, correct)
        self.client.force_authenticate(self.student)

        profile = {c['concept_code']: c for c in self.client.get('/api/learning/profile/').data['concepts']}
        self.assertEqual(profile['bfs']['mastery'], 1.0)
        self.assertEqual(profile['bfs']['confidence'], 'high')
        self.assertAlmostEqual(profile['file-fifo']['mastery'], 1 / 3)
        self.assertEqual(profile['file-fifo']['confidence'], 'medium')

        recs = self.client.get('/api/learning/recommendations/').data['recommendations']
        self.assertEqual([(r['concept_code'], r['action']) for r in recs],
                         [('file-fifo', 'revision'), ('bfs', 'advance')])

    def test_uncertain_and_invalid_observations_are_ignored(self):
        self.observe(self.student, self.bfs, False, confidence=LOW)
        self.observe(self.student, self.bfs, False, valid=False)
        self.client.force_authenticate(self.student)
        c = self.client.get('/api/learning/profile/').data['concepts']
        self.assertTrue(all(x['mastery'] is None for x in c))

    def test_students_are_isolated(self):
        for _ in range(6):
            self.observe(self.other, self.bfs, False)
        self.client.force_authenticate(self.student)
        self.assertEqual(self.client.get('/api/learning/profile/').data, {'concepts': []})

    def test_anonymous_is_rejected(self):
        self.assertEqual(self.client.get('/api/learning/profile/').status_code, 403)