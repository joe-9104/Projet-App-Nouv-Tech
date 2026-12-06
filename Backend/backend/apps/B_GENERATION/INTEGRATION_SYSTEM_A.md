# Integration System B <-> System A (recherche RAG)

System B ne lit jamais les PDF : il demande des passages au System A et en garde un snapshot
(`ContextPassage` : texte, page, chapitre, reference, score, figures).

## Brancher la vraie recherche

Dans `apps/B_GENERATION/.env.b` (ou dans settings.py) :

```
GENERATION_RETRIEVER=apps.B_GENERATION.generation.services.a_rag_retriever.ARagRetriever
```

Sans cette ligne, B utilise un mini-cours de test (aucun document, aucun modele d'embeddings necessaire).

## Perimetre d'une demande (`scope`)

```json
{"document_ids": ["<uuid du document>"], "page_range": {"start": 0, "end": 5}}
```

- `document_ids` : documents du cours. Seuls ceux de l'etudiant (`owner`) sont interroges.
  Sans `document_ids`, tous ses documents **indexes** sont interroges.
- `page_range` (ou `"pages": [debut, fin]`) : limite la recherche a ces pages.
  Les numeros de page sont ceux de System A (`page_index`, qui commence a 0), sans conversion.
- L'historique de l'etudiant (System C) est range par cours : `course_key` = ids de documents tries.

## Ce que fait l'adaptateur

| System A (`DocumentSearchService.search`) | System B |
|---|---|
| `ok` + chunks | `ok` + passages (`passage_ref` = id du chunk, `chapter` = `section_title`, `score` = `relevance_score`) |
| `insufficient_results` (sous `RAG_RELEVANCE_THRESHOLD`) | `insufficient` -> demande en `insufficient_context`, LLM non appele |
| `no_results`, `not_indexed` | `empty` -> idem |
| `IndexingError` (ex. modele d'embeddings indisponible) | `error` -> demande en `failed` |

Les figures associees a un passage (`FigurePassageAssociation`, confiance non faible) sont ajoutees
au texte du passage (`Figure p. N : legende`) et listees dans `figure_refs` (ids des assets).

En mode QCM adaptatif, B fait **deux recherches** (la demande de l'etudiant, puis ses notions faibles)
et fusionne les passages sans doublon : la demande n'est pas diluee, donc elle reste au-dessus du seuil.

## Procedure de test de bout en bout (machine ou System A fonctionne : pgvector + modele d'embeddings)

1. Fusionner la branche `systeme_B`, puis `pip install -r Backend/requirements.txt`.
2. `python manage.py migrate --settings=backend_django_server.settings_b_dev`
3. Creer `apps/B_GENERATION/.env.b` a partir de `.env.b.example` : fournisseur LLM + ligne `GENERATION_RETRIEVER` ci-dessus.
4. Se connecter (admin ou `/api/auth/login/`), envoyer un PDF (`POST /api/documents/upload/`),
   attendre le statut `ready`, puis `POST /api/documents/<id>/index/`.
5. `POST /api/quizzes/generate/` avec `{"query": "...", "scope": {"document_ids": ["<id>"]}}`.
6. Verifier dans l'admin : **Context passages** doit contenir des `passage_ref` du type `chk_...`, avec le bon document.
7. Repondre au quiz (`/api/quizzes/<id>/submit/`), puis regenerer : le mode doit passer a `adaptive`.

## Tests automatiques

`python manage.py test apps.B_GENERATION` : les tests de l'adaptateur utilisent le vrai code d'indexation et de
recherche de System A avec un encodeur de test (sans torch ni modele a telecharger). Ils sont ignores si System A est absent.

## Test local leger (sans torch, sans pgvector, sans modele a telecharger)

Pour verifier le parcours B <-> A sur un PC modeste. Le vrai code de System A est utilise (decoupage, indexation,
recherche, propriete des documents, figures) ; seul le modele d'embeddings est remplace par un encodeur lexical leger
(`generation/services/dev_encoder.py`). La similarite est lexicale, pas semantique : ce n'est pas un test de qualite de recherche,
et l'extraction de PDF (MinerU) n'est pas testee.

```powershell
$env:DJANGO_SETTINGS_MODULE = "backend_django_server.settings_b_sqlite"
python manage.py migrate
python manage.py createsuperuser
python manage.py seed_demo_course --username <votre compte>
```

`seed_demo_course` cree un cours de demonstration (5 chapitres sur les graphes) et affiche son `id`. Puis, dans `.env.b` :

```
GENERATION_RETRIEVER=apps.B_GENERATION.generation.services.a_rag_retriever.ARagLightRetriever
```

et dans le champ `scope` d'une demande : `{"document_ids": ["<id affiche>"]}`.
Cette base SQLite (`db_b_dev.sqlite3`) est separee de PostgreSQL. `ARagLightRetriever` abaisse le seuil de pertinence
de System A pendant sa recherche : ne pas l'utiliser en production.
