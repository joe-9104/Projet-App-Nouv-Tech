# API de System B pour le frontend (Athenia)

Authentification : session Django + CSRF (comme `/api/auth/`). Toutes les adresses ci-dessous exigent d'etre connecte
et ne montrent que les donnees de l'etudiant.

## Quiz (`/api/quizzes/`)

| Adresse | Role |
|---|---|
| `POST /api/quizzes/generate/` | Genere un QCM (general la 1re fois sur un cours, sinon cible sur les faiblesses) |
| `GET /api/quizzes/` | Mes quiz |
| `GET /api/quizzes/<id>/` | Un quiz, **sans** bonnes reponses ni explications |
| `POST /api/quizzes/<id>/submit/` | Soumet, corrige, renvoie le contrat officiel B -> C enrichi (voir INTEGRATION_SYSTEM_C.md) |
| `GET /api/quizzes/history/?document_id=` | Historique des evaluations (une ligne par tentative) |
| `GET /api/quizzes/attempts/<id>/` | Correction detaillee d'une tentative |
| `GET /api/quizzes/<id>/results/` | Correction de ma derniere tentative sur ce quiz |
| `GET /api/quizzes/profile/?course_key=` | Profil vu par B (utile pour verifier System C) |

### `POST /api/quizzes/generate/`

Accepte le format du frontend **et** celui de B ; tous les champs sont facultatifs.

| Frontend | B | Valeurs |
|---|---|---|
| `document_id` | `scope.document_ids` | UUID du document (= le cours) |
| `course_id` | `scope.course_id` | conserve, non utilise pour l'historique |
| `concept_ids` | `query` | notions ciblees (utilisees comme sujet si `query` est vide) |
| `count` | `num_questions` | 1 a 20 (defaut 5) |
| `difficulty` | `difficulty` | `foundational`=easy, `exam`=medium, `research`=hard (ou easy/medium/hard) ; vide = selon le niveau de l'etudiant |
| `types` | `question_type` | `single-qcm`, `conceptual-derivation` -> choix unique ; `multi-select` -> choix multiple |
| | `mode` | `auto` (adapte au profil) ou `general` |

Reponse : `status` (`succeeded`, `insufficient_context`, `failed`), `mode` (`initial` ou `adaptive`), `profile_used`, `quiz`.
Chaque question contient les noms de B (`text`, `choices[{id, position, text}]`, `concept`) **et** ceux du frontend
(`prompt`, `options[{id (texte), text}]`, `conceptId`, `source{page, section}`).

### `POST /api/quizzes/<id>/submit/`

`answers` : soit `[{"question_id": 7, "choice_ids": [26]}]`, soit un dictionnaire `{"7": "26"}`
(choix multiple : `{"7": ["26", "27"]}`). Une question sans reponse compte comme fausse.

## Ce qui n'existe PAS encore cote System B

- `POST /api/ai/chat/`, `POST /api/ai/transform/`, `GET/POST /api/summaries/`, `DELETE /api/summaries/<id>/` :
  la generation de resumes/explications existe (`POST /api/generation/requests/`, GEN-02), mais pas ces adresses
  ni les actions `simplify` et `notes`, ni le chat avec conversation. A decider avec l'equipe.

## Resumes et explications (`/api/generation/requests/`)

`POST` `{"kind": "summary" | "explanation", "query": "...", "scope": {"document_ids": ["<id>"]}}` puis
`GET /api/generation/requests/<id>/`. La reponse contient `content.body` avec des citations `[S1]`, `[S2]` et `content.sources`
(passage, page, chapitre).

## Verifier System B de bout en bout

```
python manage.py verify_system_b            # parcours complet avec la configuration reelle (LLM, recherche, base)
python manage.py verify_system_b --show     # affiche aussi les QCM (bonnes reponses marquees *) pour relecture
python manage.py verify_system_b --fake     # sans reseau (LLM factice)
```

Chaque controle affiche PASS, WARN (a regarder a l'oeil) ou FAIL ; les donnees creees sont supprimees a la fin.
