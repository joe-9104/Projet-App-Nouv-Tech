# Propriétaire : C2 (REC-01, REC-02).
from django.test import SimpleTestCase

from apps.C_LEARNER.learner.contracts import MasteryEstimate
from apps.C_LEARNER.learner.services.recommendations import (
    ADVANCE, COLLECT_MORE, DIAGNOSTIC, PRACTICE, REVISION,
    recommend, recommend_for_concept,
)


def est(code, mastery, confidence="high", n=10):
    return MasteryEstimate(code, mastery, confidence, n)


class RecommendForConceptTest(SimpleTestCase):
    def test_unknown_mastery_gives_diagnostic(self):
        r = recommend_for_concept(MasteryEstimate("C01", None, "none", 0))
        self.assertEqual(r.action, DIAGNOSTIC)

    def test_low_confidence_gives_more_observations_even_if_mastery_is_bad(self):
        r = recommend_for_concept(est("C01", 0.0, "low", 1))
        self.assertEqual(r.action, COLLECT_MORE)

    def test_weak_mastery_gives_revision(self):
        self.assertEqual(recommend_for_concept(est("C01", 0.35, "medium", 5)).action, REVISION)

    def test_thresholds(self):
        self.assertEqual(recommend_for_concept(est("C", 0.49)).action, REVISION)
        self.assertEqual(recommend_for_concept(est("C", 0.50)).action, PRACTICE)
        self.assertEqual(recommend_for_concept(est("C", 0.74)).action, PRACTICE)
        self.assertEqual(recommend_for_concept(est("C", 0.75)).action, ADVANCE)

    def test_reason_is_explicit_and_mentions_the_mastery(self):
        r = recommend_for_concept(est("C01", 0.4, "medium", 5))
        self.assertIn("40 %", r.reason)
        self.assertTrue(r.reason)

    def test_to_dict(self):
        d = recommend_for_concept(est("C01", 0.4, "medium", 5)).to_dict()
        self.assertEqual(
            set(d), {"concept_code", "action", "reason", "mastery", "confidence"}
        )


class ColdStartTest(SimpleTestCase):
    def test_no_data_at_all_gives_one_global_diagnostic(self):
        result = recommend([])
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0].action, DIAGNOSTIC)
        self.assertIsNone(result[0].concept_code)

    def test_catalog_concepts_without_data_get_a_diagnostic_not_a_weak_level(self):
        result = recommend([est("C01", 0.9)], catalog_codes=["C01", "C02"])
        by_code = {r.concept_code: r.action for r in result}
        self.assertEqual(by_code["C01"], ADVANCE)
        self.assertEqual(by_code["C02"], DIAGNOSTIC)

    def test_catalog_only_gives_diagnostic_per_concept(self):
        result = recommend([], catalog_codes=["C01", "C02"])
        self.assertEqual([r.action for r in result], [DIAGNOSTIC, DIAGNOSTIC])


class OrderingAndFocusTest(SimpleTestCase):
    def test_weakest_concepts_come_first(self):
        result = recommend([est("C01", 0.9), est("C02", 0.3), est("C03", 0.6), est("C04", 0.1)])
        self.assertEqual([r.concept_code for r in result], ["C04", "C02", "C03", "C01"])

    def test_focus_restricts_to_requested_concepts(self):
        result = recommend([est("C01", 0.9), est("C02", 0.3)], focus_concepts=["C01"])
        self.assertEqual([r.concept_code for r in result], ["C01"])

    def test_focus_on_concept_without_data_gives_diagnostic(self):
        result = recommend([est("C01", 0.9)], focus_concepts=["C09"])
        self.assertEqual(result[0].concept_code, "C09")
        self.assertEqual(result[0].action, DIAGNOSTIC)