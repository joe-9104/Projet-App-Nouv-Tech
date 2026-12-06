# Integration System B <-> System C

System B (generation / QCM / correction) a besoin de System C (profil apprenant) dans les deux sens.
Tant que C n'est pas termine, B fonctionne seul avec une version locale : rien ne bloque.

## Le parcours

1. L'etudiant demande un QCM sur un cours (`POST /api/quizzes/generate/`).
2. B demande a C le profil de l'etudiant **pour ce cours** (`get_profile`).
   - `is_first_time = True`  -> B genere directement un QCM general (cold start).
   - sinon -> B utilise le niveau, les notions faibles et les erreurs recentes pour cibler le QCM.
3. L'etudiant repond (`POST /api/quizzes/<id>/submit/`). B corrige et enregistre le detail de chaque reponse.
4. B envoie l'activite a C au **format officiel** (`record_activity`) pour qu'il mette a jour le profil.
5. A la demande suivante, retour a l'etape 2 : le profil a change, le QCM aussi.

"Ce cours" = `course_key` : les ids de documents du perimetre (`scope.document_ids`), tries et joints par une
virgule, ou `default` si aucun document n'est precise. Avec un seul document, `course_key` = `document_id`.

## B -> C : le contrat officiel (specification PFA, page 19)

C implemente un recepteur :

```python
class MonSink:
    def record_activity(self, payload: dict):
        ...
```

`payload` (valide par le schema Zod `frontend/types/system-b-to-c.ts`) :

```json
{
  "user_id": "12",
  "activity_id": "<id du quiz>",
  "activity_type": "QCM",
  "score": 60.0,
  "total_questions": 5,
  "completed_at": "2026-12-05T14:30:00Z",
  "document_id": "<id du document / course_key>",
  "answers": [
    {"question_id": "7", "concept_id": "parcours-en-largeur", "is_correct": true,
     "points_obtained": 1.0, "points_max": 1.0, "concept_label": "Parcours en largeur"}
  ],
  "attempt_id": "<id de la tentative>"
}
```

- `score` : pourcentage 0 a 100. `concept_id` : identifiant stable derive de l'etiquette du concept
  (`concept_id_for("Parcours en largeur") == "parcours-en-largeur"`).
- Champs **additionnels** a ignorer si inutiles : `attempt_id` (racine) et `concept_label` (par reponse).
- `record_activity` est appele a chaque correction. Si elle leve une exception, la correction de l'etudiant
  n'est pas affectee (B journalise l'erreur).
- Le meme payload (+ `attempt_number`, `points`, `max_points`, `results`, `profile_after`) est renvoye a
  l'appelant de `POST /api/quizzes/<id>/submit/`.

## C -> B : un fournisseur de profil

```python
from apps.B_GENERATION.generation.learner_contracts import LearnerProfile, ConceptStat, MistakeRecord

class MonProfileProvider:
    def get_profile(self, owner, course_key) -> LearnerProfile:
        ...
```

| Champ de `LearnerProfile` | Sens |
|---|---|
| `course_key` | le cours |
| `is_first_time` | `True` s'il n'y a aucune reponse connue sur ce cours |
| `overall_level` | `beginner`, `intermediate` ou `advanced` (ou `None`) |
| `overall_mastery` | 0 a 1 |
| `known_concepts` | etiquettes de concepts deja vues (B les reutilise pour rester coherent) |
| `weak_concepts` | liste de `ConceptStat(concept, attempts, correct, mastery, last_seen)` |
| `recent_mistakes` | liste de `MistakeRecord(concept, question_text, times_wrong)` |

## Brancher le vrai System C

Dans `settings.py` (ou `apps/B_GENERATION/.env.b`) :

```
GENERATION_PROFILE_PROVIDER=chemin.vers.MonProfileProvider
GENERATION_PROFILE_SINK=chemin.vers.MonSink
```

## Alternative : lire directement les tables de B

Chaque reponse est aussi conservee dans `quizzes.AnswerResult` (`is_correct`, `concept_label`, `difficulty`,
`selected_choice_ids`, `expected_choice_ids`, `source_refs`, `created_at`), reliee a
`AttemptAnswer -> QuizAttempt (owner, activity.course_key)`.

## Voir ce que B voit

`GET /api/quizzes/profile/?course_key=<document_id>` renvoie le profil utilise (celui de C une fois branche).


## Etat actuel du System C (squelette `apps/C_LEARNER/learner`)

Le squelette de C separe deux roles : **C1** (donnees : `services/observations.py`, LEARN-02) et **C2** (calculs :
`services/mastery.py`, LEARN-03 ; profil et recommandations dans `views.py`/`urls.py`, LEARN-04 et REC-02).
B est deja pret pour les deux.

### Ce que C1 doit ecrire (B -> C)

Dans `apps/C_LEARNER/learner/services/observations.py` :

```python
def record_activity(payload: dict) -> None:
    """Recoit le contrat officiel B -> C (page 19), le valide et enregistre les observations."""
```

B l'appelle automatiquement (`CLearnerSink`, le recepteur par defaut) apres chaque correction : rien a configurer.
Tant que la fonction n'existe pas, B journalise seulement, et garde le detail dans `quizzes.AnswerResult`.

Correspondance avec `contracts.Observation` de C :

| `Observation` (C) | fourni par B (`payload["answers"][i]`) |
|---|---|
| `concept_code` | a deduire par C1 de `concept_id` (identifiant stable, ex. `parcours-en-largeur`) et `concept_label` |
| `is_correct` | `is_correct` |
| `is_valid` | a decider par C1 (ex. `False` si le concept n'est pas reconnu) |
| `mapping_confidence` | a decider par C1 : B ne fournit qu'un concept **candidat** (ticket GEN-03), c'est a C1 de le rattacher a un `Concept` avec un niveau de confiance |

Idempotence : `activity_id` (id du quiz) + `attempt_id` identifient une tentative ; une meme tentative ne doit pas etre comptee deux fois.

### Ce que C2 doit fournir (C -> B)

Un fournisseur de profil, a brancher par `GENERATION_PROFILE_PROVIDER=chemin.vers.MonProfileProvider`
(methode `get_profile(owner, course_key) -> LearnerProfile`, voir plus haut). Points d'attention :

- une notion sans observation valide a `mastery = None` chez C : elle doit etre **absente** de `weak_concepts`
  (B ne traite pas « inconnu » comme « faible », il couvre simplement tout le cours) ;
- `is_first_time = True` s'il n'y a aucune observation valide sur ce cours (cold start) ;
- `known_concepts` : les etiquettes que B reutilisera pour garder des concepts coherents d'un QCM a l'autre.

Les routes de C (`/api/learning/`) sont independantes de celles de B (`/api/quizzes/`, `/api/generation/`).
