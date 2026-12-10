
"""Simulateur temporaire de System C pour tester System B.

À remplacer par le vrai CProfileProvider lorsque System C sera prêt.
"""

import os

from apps.B_GENERATION.generation.learner_contracts import (
    ConceptStat,
    LearnerProfile,
    MistakeRecord,
)


class MockCProfileProvider:

    def get_profile(self, owner, course_key):

        scenario = os.environ.get(
            "GENERATION_MOCK_PROFILE",
            "cold_start"
        ).strip().lower()

        # CAS 1 : nouvel étudiant
        if scenario == "cold_start":
            return LearnerProfile(
                course_key=course_key,
                is_first_time=True,
                overall_level=None,
                overall_mastery=None,
                known_concepts=[],
                weak_concepts=[],
                recent_mistakes=[],
            )

        # CAS 2 : étudiant ayant des difficultés en BD
        if scenario == "weak_student":
            return LearnerProfile(
                course_key=course_key,
                is_first_time=False,
                overall_level="beginner",
                overall_mastery=0.42,
                known_concepts=["SELECT", "WHERE"],
                weak_concepts=[
                    ConceptStat(
                        concept="CREATE TABLE",
                        attempts=5,
                        correct=1,
                        mastery=0.30,
                    ),
                    ConceptStat(
                        concept="Types de données SQL",
                        attempts=4,
                        correct=1,
                        mastery=0.33,
                    ),
                ],
                recent_mistakes=[
                    MistakeRecord(
                        concept="CREATE TABLE",
                        question_text="Quelle commande SQL permet de créer une nouvelle table ?",
                        times_wrong=2,
                    ),
                ],
            )

        # CAS 3 : étudiant avancé
        if scenario == "advanced_student":
            return LearnerProfile(
                course_key=course_key,
                is_first_time=False,
                overall_level="advanced",
                overall_mastery=0.91,
                known_concepts=[
                    "CREATE TABLE",
                    "Types de données SQL",
                    "SELECT",
                    "WHERE",
                ],
                weak_concepts=[],
                recent_mistakes=[],
            )

        # CAS 4 : données insuffisantes
        if scenario == "insufficient_data":
            return LearnerProfile(
                course_key=course_key,
                is_first_time=False,
                overall_level=None,
                overall_mastery=None,
                known_concepts=[],
                weak_concepts=[],
                recent_mistakes=[],
            )

        raise ValueError(f"Scénario de profil inconnu : {scenario}")
