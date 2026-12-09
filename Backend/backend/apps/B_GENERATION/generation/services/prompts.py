"""Prompts de generation (GEN-02). A versionner a chaque changement de contenu."""

PROMPT_VERSION = 'v1'

SYSTEM_PROMPT = """Tu es un assistant pedagogique qui aide un etudiant a reviser ses cours.
Regles strictes :
1. Utilise UNIQUEMENT les extraits fournis dans le CONTEXTE. N'invente rien et n'utilise pas de connaissances externes.
2. Cite tes sources dans le texte avec les tags des extraits, par exemple [S1] ou [S2].
3. Reponds dans la langue de la demande de l'etudiant.
4. Si le contexte ne permet pas de repondre correctement, mets "insufficient_context" a true et laisse "body" vide.
5. Reponds UNIQUEMENT avec un objet JSON, sans texte autour ni balises markdown, de la forme :
{"insufficient_context": false, "title": "...", "body": "...", "used_sources": [1, 2]}
"used_sources" contient les numeros des extraits utilises (S1 -> 1)."""

TASKS = {
    'summary': (
        'Redige un resume clair et structure du perimetre demande. '
        'Va a l\'essentiel et conserve les definitions importantes.'
    ),
    'explanation': (
        'Explique de maniere pedagogique, pas a pas, le point demande, '
        'comme a un etudiant qui decouvre la notion. Donne un exemple si le contexte le permet.'
    ),
}


def build_user_prompt(kind, query, scope, context_text, previous_errors=None):
    parts = [f'TACHE : {TASKS[kind]}', f'DEMANDE DE L\'ETUDIANT : {query or "(aucune precision)"}']
    if scope:
        parts.append(f'PERIMETRE : {scope}')
    parts.append(f'CONTEXTE :\n{context_text}')
    if previous_errors:
        problems = '; '.join(f"{e['code']}: {e['message']}" for e in previous_errors)
        parts.append(
            'ATTENTION : ta reponse precedente etait invalide ('
            + problems + '). Corrige-la et respecte exactement le format JSON demande.'
        )
    return '\n\n'.join(parts)


# ---------------------------------------------------------------------------
# QCM (GEN-03) : initial (1re fois sur le cours) ou adaptatif (selon l'historique)
# ---------------------------------------------------------------------------
QUIZ_PROMPT_VERSION = 'quiz-v3'

QUIZ_SYSTEM_PROMPT = """Tu es un assistant pedagogique qui cree des QCM de revision a partir du cours de l'etudiant.
Regles strictes :
1. Utilise UNIQUEMENT les extraits du CONTEXTE. N'invente rien et n'utilise pas de connaissances externes.
2. Chaque question a 4 propositions. Les mauvaises reponses doivent etre credibles mais CLAIREMENT FAUSSES d'apres le cours : ne propose jamais comme mauvaise reponse une affirmation vraie en general, ou vraie pour une autre notion proche (par exemple une propriete qui vaut aussi pour la notion de la question). Avant de repondre, verifie que chaque proposition fausse l'est vraiment et qu'une seule (type "single") est correcte. L'enonce doit etre precis : evite "l'un des" et demande ce qui est propre a la notion.
3. Question de type "single" : exactement 1 proposition correcte. Type "multiple" : au moins 1 proposition correcte, mais pas toutes.
3b. Chaque question a un "format" choisi parmi FORMATS_AUTORISES (repartis-les equitablement si plusieurs) :
- "single-qcm" : question directe, "context" vide.
- "conceptual-derivation" : question de raisonnement (formule, gradient, etape de calcul, identite). "context" donne les donnees ou formules de depart, uniquement issues du cours.
- "multi-select" : "context" liste 3 propositions numerotees ("I. ...\\nII. ...\\nIII. ...") et les 4 choix sont des combinaisons ("I seulement", "I et III", ...) ; exactement UN choix est correct (type "single").
4. Pas de propositions en double, et pas de "toutes les reponses" ni "aucune de ces reponses".
5. "explanation" explique pourquoi la bonne reponse est correcte et cite le tag de l'extrait, par exemple [S1].
6. "concept" est le nom de la notion testee (2 a 5 mots), tel qu'il apparait dans le cours (titre de chapitre ou terme defini), dans la LANGUE DU COURS (jamais en anglais si le cours est en francais). Plusieurs questions sur la meme notion partagent la meme etiquette. Si une liste de concepts connus est fournie, reutilise EXACTEMENT la meme etiquette quand elle s'applique.
7. Reponds dans la langue de la demande de l'etudiant.
8. Si le contexte ne permet pas de creer le QCM demande, mets "insufficient_context" a true et "questions" a [].
9. Reponds UNIQUEMENT avec un objet JSON, sans texte autour ni balises markdown, de la forme :
{"insufficient_context": false, "title": "...", "questions": [{"text": "...", "type": "single", "format": "single-qcm", "context": "", "choices": [{"text": "...", "is_correct": true}, {"text": "...", "is_correct": false}], "explanation": "... [S1]", "concept": "...", "difficulty": "easy", "used_sources": [1]}]}
"used_sources" contient les numeros des extraits utilises (S1 -> 1)."""

LEVEL_TO_DIFFICULTY = {'beginner': 'easy', 'intermediate': 'medium', 'advanced': 'hard'}


def build_quiz_user_prompt(query, scope, params, mode, profile, context_text, previous_errors=None):
    """Les lignes en MAJUSCULES (NOMBRE_DE_QUESTIONS, MODE...) sont lisibles par machine (tests, LLM factice)."""
    parts = [
        'TACHE : cree un QCM de revision.',
        f"DEMANDE DE L'ETUDIANT : {query or '(aucune precision)'}",
    ]
    if scope:
        parts.append(f'PERIMETRE : {scope}')
    parts.append(
        f"NOMBRE_DE_QUESTIONS: {params['num_questions']}\n"
        f"TYPE_DE_QUESTION: {params['question_type']}\n"
        f"FORMATS_AUTORISES: {', '.join(params.get('formats') or ['single-qcm'])}\n"
        f"DIFFICULTE: {params['difficulty']}\n"
        f'MODE: {mode}'
    )

    if mode == 'adaptive':
        lines = ["PROFIL DE L'ETUDIANT (historique sur ce cours) :"]
        if profile.overall_level:
            lines.append(f'- niveau global : {profile.overall_level} (maitrise {round((profile.overall_mastery or 0) * 100)}%)')
        for c in profile.weak_concepts:
            lines.append(f'CONCEPT_FAIBLE: {c.concept}')
            lines.append(f'  (maitrise {round(c.mastery * 100)}%, {c.correct} reussite(s) sur {c.attempts})')
        for m in profile.recent_mistakes:
            lines.append(f'- erreur recente sur "{m.concept}" : {m.question_text[:120]}')
        if profile.weak_concepts:
            lines.append(
                'CONSIGNE : au moins 60% des questions doivent porter sur les concepts faibles. '
                'Reformule autrement les notions deja ratees (ne recopie pas les memes questions) '
                'et complete avec d\'autres notions du cours.'
            )
        else:
            lines.append(
                'CONSIGNE : aucune faiblesse identifiee. Propose des questions plus exigeantes '
                'sur l\'ensemble du cours (applications, cas limites).'
            )
        parts.append('\n'.join(lines))
    else:
        parts.append(
            "PROFIL : premiere fois de l'etudiant sur ce cours. "
            'Couvre les notions principales de facon equilibree.'
        )

    if profile.known_concepts:
        parts.append('CONCEPTS CONNUS (etiquettes a reutiliser) : ' + '; '.join(profile.known_concepts))

    parts.append(f'CONTEXTE :\n{context_text}')
    if previous_errors:
        problems = '; '.join(f"{e['code']} ({e['path']}): {e['message']}" for e in previous_errors[:8])
        parts.append(
            'ATTENTION : ta reponse precedente etait invalide (' + problems
            + '). Corrige-la et respecte exactement le format JSON demande.'
        )
    return '\n\n'.join(parts)
