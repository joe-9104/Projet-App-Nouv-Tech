# Propriétaire : C2 (LEARN-03).
from django.test import SimpleTestCase

from apps.C_LEARNER.learner.contracts import MasteryEstimate, Observation
from apps.C_LEARNER.learner.services.mastery import (
    confidence_level,
    estimate_all,
    estimate_mastery,
)


def obs(concept="C01", correct=True, valid=True, mapping="high"):
    return Observation(concept, correct, valid, mapping)


def many(n_correct, n_wrong, concept="C01"):
    return [obs(concept, True) for _ in range(n_correct)] + [
        obs(concept, False) for _ in range(n_wrong)
    ]


class ContractSmokeTest(SimpleTestCase):
    def test_unknown_mastery_is_none(self):
        e = MasteryEstimate("C01", None, "none", 0)
        self.assertIsNone(e.mastery)


class EstimateMasteryTest(SimpleTestCase):
    def test_no_observation_means_unknown_not_zero(self):
        e = estimate_mastery("C01", [])
        self.assertIsNone(e.mastery)
        self.assertEqual(e.confidence, "none")
        self.assertEqual(e.observations, 0)

    def test_single_correct_answer_is_low_confidence(self):
        e = estimate_mastery("C01", [obs()])
        self.assertEqual(e.mastery, 1.0)
        self.assertEqual(e.confidence, "low")
        self.assertEqual(e.observations, 1)

    def test_three_correct_out_of_five(self):
        e = estimate_mastery("C01", many(3, 2))
        self.assertAlmostEqual(e.mastery, 0.6)
        self.assertEqual(e.confidence, "medium")
        self.assertEqual(e.observations, 5)

    def test_more_than_five_gives_high_confidence(self):
        e = estimate_mastery("C01", many(4, 2))
        self.assertEqual(e.confidence, "high")

    def test_all_invalid_gives_no_estimate(self):
        e = estimate_mastery("C01", [obs(valid=False), obs(valid=False)])
        self.assertIsNone(e.mastery)
        self.assertEqual(e.confidence, "none")

    def test_uncertain_mapping_is_excluded(self):
        e = estimate_mastery("C01", [obs(mapping="low"), obs(mapping="medium")])
        self.assertIsNone(e.mastery)
        self.assertEqual(e.observations, 0)

    def test_invalid_observations_do_not_change_the_result(self):
        base = many(2, 1)
        noisy = base + [obs(correct=False, valid=False)] * 10
        self.assertEqual(estimate_mastery("C01", base), estimate_mastery("C01", noisy))

    def test_other_concepts_are_ignored(self):
        e = estimate_mastery("C01", many(1, 0, "C01") + many(0, 5, "C02"))
        self.assertEqual(e.mastery, 1.0)
        self.assertEqual(e.observations, 1)

    def test_deterministic(self):
        data = many(3, 2)
        self.assertEqual(estimate_mastery("C01", data), estimate_mastery("C01", data))


class ConfidenceLevelTest(SimpleTestCase):
    def test_boundaries(self):
        expected = {0: "none", 1: "low", 2: "low", 3: "medium", 5: "medium", 6: "high", 100: "high"}
        for n, level in expected.items():
            self.assertEqual(confidence_level(n), level, n)


class EstimateAllTest(SimpleTestCase):
    def test_each_concept_is_independent(self):
        result = estimate_all(many(2, 0, "C02") + many(0, 1, "C01"))
        self.assertEqual([e.concept_code for e in result], ["C01", "C02"])
        self.assertEqual(result[0].mastery, 0.0)
        self.assertEqual(result[1].mastery, 1.0)

    def test_empty_input(self):
        self.assertEqual(estimate_all([]), [])

    def test_concept_with_only_invalid_observations_is_unknown(self):
        result = estimate_all([obs("C03", valid=False)])
        self.assertEqual(len(result), 1)
        self.assertIsNone(result[0].mastery)