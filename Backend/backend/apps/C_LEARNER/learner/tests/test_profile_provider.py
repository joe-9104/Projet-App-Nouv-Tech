# Propriétaire : C2. Fournisseur de profil pour B + parcours de bout en bout B -> C1 -> C2.
import uuid
from datetime import datetime, timezone as dt_timezone

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from django.test import override_settings

from apps.B_GENERATION.quizzes.models import Question, QuizActivity
from apps.C_LEARNER.learner.models import Concept, LearningObservation, QuestionConcept
from apps.C_LEARNER.learner.services.observations import record_activity
from apps.C_LEARNER.learner.services.profile_provider import CProfileProvider

HIGH = QuestionConcept.MappingConfidence.HIGH
MEDIUM = QuestionConcept.MappingConfidence.MEDIUM
LOW = QuestionConcept.MappingConfidence.LOW
DOC = "doc_1"


class ProviderTests(TestCase):
    def setUp(self):
        self.student = get_user_model().objects.create_user(username="etu", password="x")
        self.activity = QuizActivity.objects.create(
            owner=self.student, title="Quiz", course_key=DOC,
            status=QuizActivity.Status.PUBLISHED,
        )
        self.question = Question.objects.create(
            activity=self.activity, position=1, text="Qu'est-ce qu'une file ?",
            question_type=Question.QuestionType.SINGLE, concept_label="x",
        )
        self.fifo = Concept.objects.create(code="file-fifo", nom="File FIFO")
        self.bfs = Concept.objects.create(code="bfs", nom="Parcours en largeur")

    def observe(self, concept, correct, confidence=HIGH, valid=True, doc=DOC):
        return LearningObservation.objects.create(
            student=self.student, question=self.question, concept=concept,
            activity_id=uuid.uuid4(), attempt_id=uuid.uuid4(), document_id=doc,
            is_correct=correct, is_valid=valid, mapping_confidence=confidence,
            completed_at=datetime(2026, 12, 1, tzinfo=dt_timezone.utc),
        )

    def test_first_time_without_observation(self):
        p = CProfileProvider().get_profile(self.student, DOC)
        self.assertTrue(p.is_first_time)
        self.assertEqual(p.weak_concepts, [])
        self.assertEqual(p.known_concepts, [])
        self.assertIsNone(p.overall_mastery)

    def test_only_low_or_invalid_observations_is_still_first_time(self):
        self.observe(self.fifo, False, confidence=LOW)
        self.observe(self.fifo, False, valid=False)
        self.assertTrue(CProfileProvider().get_profile(self.student, DOC).is_first_time)

    def test_weak_concept_known_concept_and_mistakes(self):
        for c in (False, False, True):
            self.observe(self.fifo, c)
        for _ in range(3):
            self.observe(self.bfs, True)
        p = CProfileProvider().get_profile(self.student, DOC)
        self.assertFalse(p.is_first_time)
        self.assertEqual(p.known_concepts, ["File FIFO", "Parcours en largeur"])
        self.assertEqual([w.concept for w in p.weak_concepts], ["File FIFO"])
        self.assertEqual((p.weak_concepts[0].attempts, p.weak_concepts[0].correct), (3, 1))
        self.assertAlmostEqual(p.overall_mastery, (1 / 3 + 1) / 2)
        self.assertEqual(p.overall_level, "intermediate")
        self.assertEqual(p.recent_mistakes[0].concept, "File FIFO")
        self.assertEqual(p.recent_mistakes[0].times_wrong, 2)

    def test_medium_observation_counts(self):
        self.observe(self.fifo, False, confidence=MEDIUM)
        p = CProfileProvider().get_profile(self.student, DOC)
        self.assertFalse(p.is_first_time)
        self.assertEqual([w.concept for w in p.weak_concepts], ["File FIFO"])

    def test_course_is_respected(self):
        self.observe(self.fifo, False, doc="autre_doc")
        self.assertTrue(CProfileProvider().get_profile(self.student, DOC).is_first_time)

    def test_anonymous_owner(self):
        self.assertTrue(CProfileProvider().get_profile(None, DOC).is_first_time)


class CatalogParamTests(TestCase):
    def test_catalog_adds_diagnostic_for_unobserved_concepts(self):
        user = get_user_model().objects.create_user(username="e", password="x")
        Concept.objects.create(code="bfs", nom="BFS")
        c = APIClient()
        c.force_authenticate(user)
        recs = c.get("/api/learning/recommendations/?catalog=true").data["recommendations"]
        self.assertEqual([(r["concept_code"], r["action"]) for r in recs], [("bfs", "diagnostic")])
        cold = c.get("/api/learning/recommendations/").data["recommendations"]
        self.assertIsNone(cold[0]["concept_code"])


@override_settings(
    GENERATION_LLM_PROVIDER='fake',
    GENERATION_RETRIEVER='apps.B_GENERATION.generation.services.retrievers.FakeRetriever',
    GENERATION_PROFILE_PROVIDER='apps.C_LEARNER.learner.services.profile_provider.CProfileProvider',
)
class EndToEndTests(TestCase):
    """B génère et corrige un QCM -> C1 enregistre (sink par défaut) -> C2 profil et recommandations."""

    DOC = '4ab37773-4b8f-42c8-85af-2458d637af46'

    def setUp(self):
        self.user = get_user_model().objects.create_user('etu', password='pw')
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def test_full_flow(self):
        # 1. Premier QCM : C répond "première fois".
        first = self.client.get(f'/api/quizzes/profile/?course_key={self.DOC}')
        self.assertEqual(first.status_code, 200, first.content)
        self.assertTrue(first.data['is_first_time'])

        # 2. L'étudiant génère puis soumet un QCM (toutes les réponses fausses ou vides).
        gen = self.client.post('/api/quizzes/generate/',
                               {'document_id': self.DOC, 'count': 3, 'types': ['single-qcm']}, format='json')
        self.assertEqual(gen.status_code, 201, gen.content)
        quiz_id = gen.data['quiz']['id']
        activity = QuizActivity.objects.get(pk=quiz_id)
        # Le faux LLM produit des libellés génériques ("Notion 1") que C1 refuse de transformer en
        # concepts : on rattache donc les questions à des concepts du catalogue (high, medium, low).
        concept = Concept.objects.create(code='bfs', nom='Parcours en largeur',
                                         aliases=['Notion 1', 'Notion 2', 'Notion 3'])
        for q, conf in zip(activity.questions.order_by('position'), (HIGH, MEDIUM, LOW)):
            QuestionConcept.objects.create(question=q, concept=concept, mapping_confidence=conf)
        answers = {}
        for q in activity.questions.all():
            wrong = q.choices.filter(is_correct=False).first()
            answers[str(q.id)] = str(wrong.id)
        sub = self.client.post(f'/api/quizzes/{quiz_id}/submit/', {'answers': answers}, format='json')
        self.assertEqual(sub.status_code, 201, sub.content)

        # 3. C1 a enregistré des observations (selon la confiance du rattachement).
        recorded = LearningObservation.objects.filter(student=self.user)
        self.assertTrue(recorded.exists())

        # 4. C2 : l'API profil/recommandations répond sans erreur, sans ignorer les observations valides.
        profile = self.client.get('/api/learning/profile/')
        recs = self.client.get('/api/learning/recommendations/')
        self.assertEqual(profile.status_code, 200)
        self.assertEqual(recs.status_code, 200)
        self.assertEqual(recorded.count(), 3)
        usable = recorded.filter(is_valid=True).exclude(mapping_confidence=LOW).count()
        self.assertEqual(usable, 2)  # high + medium ; low exclue
        self.assertEqual(sum(c['observations'] for c in profile.data['concepts']), usable)

        # 5. Le fournisseur de profil de C est bien celui que B utilise ensuite.
        second = self.client.get(f'/api/quizzes/profile/?course_key={self.DOC}')
        self.assertFalse(second.data['is_first_time'])
        self.assertIn('Parcours en largeur', second.data['weak_concepts'][0]['concept'])