# Contrat d'intégration bidirectionnelle Système B ↔ Système C

Ce document décrit l'intégration réelle vérifiée entre **Système B** (`apps.B_GENERATION`) et **Système C** (`apps.C_LEARNER`).

---

## 1. Diagramme de séquence

```mermaid
sequenceDiagram
    autonumber
    participant S as Étudiant / Frontend
    participant B as Système B (Generation & Quizzes)
    participant C1 as Système C1 (Concepts & Observations)
    participant C2 as Système C2 (Mastery & CProfileProvider)

    S->>B: POST /api/quizzes/generate/ (scope.document_ids)
    B->>C2: get_profile_provider().get_profile(owner, course_key)
    C2->>C1: Query LearningObservation(student=owner, document_id=course_key)
    C2-->>B: LearnerProfile (is_first_time, overall_level, weak_concepts, known_concepts, recent_mistakes)
    B->>B: Mode initial ou adaptive + recherche RAG ciblée + prompt LLM
    B->>C1: CLearnerSink.map_question_concepts(question) -> associate_question_concepts()
    alt Concept résolu de façon fiable
        C1->>C1: Crée QuestionConcept (high/medium, llm)
    else Concept ambigu ou inconnu peu fiable
        C1->>C1: Crée ConceptProposal (pending)
    end
    B-->>S: QuizActivity créé

    S->>B: POST /api/quizzes/{id}/submit/ (answers)
    B->>B: Correction transactionnelle (AttemptAnswer, AnswerResult, score)
    B->>C1: CLearnerSink.record_activity(payload) -> record_activity(payload)
    C1->>C1: Valide étudiant, tentative, cohérence B, QuestionConcept -> LearningObservation (idempotent)
    B->>C2: get_profile_provider().get_profile(owner, course_key)
    C2-->>B: LearnerProfile actualisé (profile_after)
    B-->>S: Score, corrections et profile_after
```

---

## 2. Contrat B → C

### Flux 1 : Association des concepts à la création des questions
- **Déclencheur** : `apps/B_GENERATION/quizzes/services/quiz_generator.py` (`persist()` lors de `generate_quiz()`).
- **Fonction appelée** : `CLearnerSink.map_question_concepts(question)` → `apps.C_LEARNER.learner.services.concepts.associate_question_concepts(question)`.
- **Entrée** : instance `quizzes.Question` (`question.concept_label`, `question.text`, `question.explanation`, `question.sources`).
- **Validations & Résolution** (`concepts.py`) :
  1. Correspondance exacte sur `Concept.code` ou normalisée sur `nom` / `aliases` → `high`.
  2. Correspondance partielle discriminante ou similarité ≥ `0.85` avec marge ≥ `0.08` → `medium`.
  3. Nouveau concept fiable (non générique, non structurel, tokens significatifs) → création verrouillée + `QuestionConcept` (`medium`).
  4. Correspondance ambiguë / incertaine / peu fiable → création d'une `ConceptProposal` (`pending`).
- **Gestion d'erreurs** : `_associate_learner_concepts()` attrape toute exception et la journalise sans bloquer la génération du QCM.

### Flux 2 : Enregistrement des observations après soumission d'un QCM
- **Déclencheur** : `apps/B_GENERATION/quizzes/services/grading.py` (`submit_attempt()`).
- **Fonction appelée** : `CLearnerSink.record_activity(payload)` → `apps.C_LEARNER.learner.services.observations.record_activity(payload)`.
- **Payload exact transmis par B** :
```json
{
  "user_id": "1",
  "activity_id": "<uuid>",
  "activity_type": "QCM",
  "score": 80.0,
  "total_questions": 5,
  "completed_at": "2026-12-10T18:00:00Z",
  "document_id": "<activity.course_key>",
  "attempt_id": "<uuid>",
  "answers": [
    {
      "question_id": "12",
      "concept_id": "parcours-en-largeur",
      "concept_label": "Parcours en largeur",
      "is_correct": true,
      "points_obtained": 1.0,
      "points_max": 1.0
    }
  ]
}
```
- **Champs obligatoires validés par C** : `user_id`, `activity_id`, `attempt_id`, `completed_at`, `answers` (liste non vide).
- **Validations de sécurité et cohérence** :
  - Vérifie l'existence de l'étudiant et de `QuizAttempt`, ainsi que `attempt.owner_id == student.pk` et `attempt.activity_id == activity_uuid`.
  - Vérifie chaque question (`question.activity_id == attempt.activity_id`), `is_correct` booléen, `points_obtained` / `points_max > 0`, et la cohérence avec `AnswerResult` de B.
  - Vérifie l'existence de `QuestionConcept`. Si `mapping_confidence == 'low'`, enregistre `LearningObservation(is_valid=False)` (exclue du calcul C2).
  - Idempotence garantie par contrainte unique `(student, activity_id, attempt_id, question, concept)` + `get_or_create`.
- **Mode d'appel & résilience** : appel **synchrone** encapsulé dans `try / except Exception` dans `grading.py` ; un échec de C n'empêche jamais la correction B.

---

## 3. Contrat C → B

- **Activation** : `GENERATION_PROFILE_PROVIDER = "apps.C_LEARNER.learner.services.profile_provider.CProfileProvider"` dans `settings.py`, `.env` et `.env.b`.
- **Fonction appelée** : `get_profile_provider().get_profile(owner, course_key) -> LearnerProfile`.
- **Filtrage par cours** : `LearningObservation.objects.filter(student=owner, document_id=course_key)` (où `course_key` = `course_key_for(request.scope)` = IDs de documents triés séparés par virgule, ou `'default'`).

### Structure exacte retournée (`LearnerProfile`)

| Champ | Type | Format / Valeurs | Origine dans C | Utilisation réelle dans B |
|---|---|---|---|---|
| `course_key` | `str` | Identifiant du cours (`document_id`) | Paramètre `course_key` | Stocké sur `QuizActivity.course_key` et `profile_snapshot` |
| `is_first_time` | `bool` | `True` si 0 observation exploitable sur ce cours | `usable_rows` vide | Détermine `mode = INITIAL` vs `ADAPTIVE` (`quiz_generator.py`) |
| `overall_level` | `Optional[str]` | `'beginner'` (<0.50), `'intermediate'` (<0.75), `'advanced'` (≥0.75), `None` | Moyenne des `MasteryEstimate.mastery` | Choisit la difficulté par défaut via `LEVEL_TO_DIFFICULTY` (`quiz_generator.py`) |
| `overall_mastery` | `Optional[float]` | `0.0` à `1.0` ou `None` | Moyenne des `MasteryEstimate.mastery` | Injecté en % dans le prompt `adaptive` (`prompts.py`) |
| `known_concepts` | `List[str]` | Noms lisibles triés (`Concept.nom`) | `usable_rows` | Injecté dans `CONCEPTS CONNUS (etiquettes a reutiliser)` (`prompts.py`) |
| `weak_concepts` | `List[ConceptStat]` | Concepts avec `mastery < 0.75` (`concept`, `attempts`, `correct`, `mastery`, `last_seen` ISO) | `estimate_all()` filtré (`mastery is not None and mastery < 0.75`) | 2e requête RAG ciblée (`queries.append(...)` dans `quiz_generator.py`) + lignes `CONCEPT_FAIBLE:` dans `prompts.py` |
| `recent_mistakes` | `List[MistakeRecord]` | Jusqu'à 5 erreurs récentes (`concept`, `question_text`, `times_wrong`) | Dernières `usable_rows` avec `is_correct=False` | Lignes `- erreur recente sur "..."` dans `prompts.py` |
