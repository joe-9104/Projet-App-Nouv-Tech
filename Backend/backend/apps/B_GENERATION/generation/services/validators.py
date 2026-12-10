"""Validation des sorties du LLM (version GEN-02 : resumes / explications).

GEN-04 ajoutera la validation des QCM dans ce meme module.
"""
import json
import re

MIN_BODY_CHARS = 20


def error(code, message, path=''):
    return {'code': code, 'message': message, 'path': path}


def _repair_invalid_json_escapes(text):
    """Double les backslashes invalides en JSON (ex: formules LaTeX \\in, \\lambda, \\{)."""
    return re.sub(r'\\(?!["\\/bfnrt]|u[0-9a-fA-F]{4})', r'\\\\', text)


def parse_llm_json(text):
    """Extrait un objet JSON d'un texte (tolere les balises ```json et echappements LaTeX)."""
    cleaned = re.sub(r'^```(?:json)?\s*|\s*```$', '', (text or '').strip())
    candidates = [cleaned]
    start, end = cleaned.find('{'), cleaned.rfind('}')
    if start != -1 and end > start:
        sliced = cleaned[start:end + 1]
        if sliced != cleaned:
            candidates.append(sliced)

    for candidate in candidates:
        for variant in (candidate, _repair_invalid_json_escapes(candidate)):
            try:
                data = json.loads(variant)
            except json.JSONDecodeError:
                continue
            if isinstance(data, dict):
                return data
    return None


def validate_text_generation(data, passage_count):
    """Renvoie la liste des erreurs (vide si la sortie est valide)."""
    if data is None:
        return [error('not_json', 'La reponse n\'est pas un objet JSON valide')]

    if data.get('insufficient_context') is True:
        return []

    errors = []
    body = data.get('body')
    if not isinstance(body, str) or len(body.strip()) < MIN_BODY_CHARS:
        errors.append(error('bad_body', f'"body" doit etre un texte d\'au moins {MIN_BODY_CHARS} caracteres', 'body'))
        body = ''
    if 'title' in data and not isinstance(data['title'], str):
        errors.append(error('bad_title', '"title" doit etre du texte', 'title'))

    used = data.get('used_sources')
    if not isinstance(used, list) or not used:
        errors.append(error('no_sources', '"used_sources" doit lister au moins une source', 'used_sources'))
        used = []
    for n in used:
        if isinstance(n, bool) or not isinstance(n, int) or not 1 <= n <= passage_count:
            errors.append(error('bad_source_ref', f'Source inconnue: {n!r} (valides: 1 a {passage_count})', 'used_sources'))

    for tag in {int(n) for n in re.findall(r'\[S(\d+)\]', body)}:
        if not 1 <= tag <= passage_count:
            errors.append(error('bad_source_tag', f'Tag [S{tag}] inexistant dans le contexte', 'body'))
    return errors


# ---------------------------------------------------------------------------
# GEN-04 : validation des QCM
# ---------------------------------------------------------------------------
MIN_CHOICES, MAX_CHOICES = 3, 5
MIN_QUESTION_CHARS = 10
MIN_EXPLANATION_CHARS = 10


def _norm(text):
    return re.sub(r'\s+', ' ', text.strip().lower())


def _validate_choices(choices, question_type, path):
    errors = []
    if not isinstance(choices, list) or not MIN_CHOICES <= len(choices) <= MAX_CHOICES:
        count = len(choices) if isinstance(choices, list) else 'aucune'
        return [error('bad_choice_count', f'Il faut entre {MIN_CHOICES} et {MAX_CHOICES} propositions ({count} recues)', f'{path}.choices')]
    seen, correct = set(), 0
    for j, choice in enumerate(choices):
        cpath = f'{path}.choices[{j}]'
        if not isinstance(choice, dict):
            errors.append(error('bad_choice', 'Une proposition doit etre un objet {"text", "is_correct"}', cpath))
            continue
        text = choice.get('text')
        if not isinstance(text, str) or not text.strip():
            errors.append(error('bad_choice_text', 'Le texte d\'une proposition est vide', cpath))
        else:
            key = _norm(text)
            if key in seen:
                errors.append(error('duplicate_choice', f'Proposition en double: {text.strip()[:40]!r}', cpath))
            seen.add(key)
        flag = choice.get('is_correct')
        if not isinstance(flag, bool):
            errors.append(error('bad_is_correct', '"is_correct" doit etre true ou false', cpath))
        elif flag:
            correct += 1
    if question_type == 'single' and correct != 1:
        errors.append(error('single_needs_one_correct', f'Une question a choix unique doit avoir exactement 1 bonne reponse ({correct} trouvees)', f'{path}.choices'))
    if question_type == 'multiple' and not 1 <= correct < len(choices):
        errors.append(error('multiple_bad_correct_count', 'Une question a choix multiple doit avoir au moins 1 bonne reponse, mais pas toutes', f'{path}.choices'))
    return errors


FORMATS = ('single-qcm', 'conceptual-derivation', 'multi-select')


def validate_quiz_generation(data, passage_count, num_questions, question_type, allowed_formats=None):
    """Renvoie la liste des erreurs d'un QCM genere (vide si valide).

    allowed_formats : formats frontend autorises (None = pas de controle du format).
    """
    if data is None:
        return [error('not_json', 'La reponse n\'est pas un objet JSON valide')]
    if data.get('insufficient_context') is True:
        return []

    questions = data.get('questions')
    if not isinstance(questions, list) or not questions:
        return [error('no_questions', '"questions" doit etre une liste non vide', 'questions')]

    errors = []
    if len(questions) != num_questions:
        errors.append(error('wrong_question_count', f'{num_questions} questions attendues, {len(questions)} recues', 'questions'))
    if 'title' in data and not isinstance(data['title'], str):
        errors.append(error('bad_title', '"title" doit etre du texte', 'title'))

    seen = set()
    for i, q in enumerate(questions):
        path = f'questions[{i}]'
        if not isinstance(q, dict):
            errors.append(error('bad_question', 'Une question doit etre un objet', path))
            continue

        text = q.get('text')
        if not isinstance(text, str) or len(text.strip()) < MIN_QUESTION_CHARS:
            errors.append(error('bad_text', f'Enonce trop court (minimum {MIN_QUESTION_CHARS} caracteres)', f'{path}.text'))
        else:
            if _norm(text) in seen:
                errors.append(error('duplicate_question', 'Question en double', f'{path}.text'))
            seen.add(_norm(text))

        qtype = q.get('type', question_type)
        if qtype != question_type:
            errors.append(error('wrong_type', f'Type attendu: {question_type!r}, recu: {qtype!r}', f'{path}.type'))

        errors.extend(_validate_choices(q.get('choices'), question_type, path))

        if allowed_formats:
            fmt = q.get('format') or allowed_formats[0]
            if fmt not in allowed_formats:
                errors.append(error('wrong_format', f'Format {fmt!r} non autorise (autorises: {", ".join(allowed_formats)})', f'{path}.format'))
            elif fmt == 'multi-select' and not (isinstance(q.get('context'), str) and q['context'].strip()):
                errors.append(error('missing_context', 'Le format multi-select exige un "context" avec les propositions I, II, III', f'{path}.context'))
        if q.get('context') is not None and not isinstance(q.get('context'), str):
            errors.append(error('bad_context', '"context" doit etre du texte', f'{path}.context'))

        explanation = q.get('explanation')
        if not isinstance(explanation, str) or len(explanation.strip()) < MIN_EXPLANATION_CHARS:
            errors.append(error('bad_explanation', 'Explication manquante ou trop courte', f'{path}.explanation'))

        concept = q.get('concept')
        if not isinstance(concept, str) or not concept.strip():
            errors.append(error('bad_concept', '"concept" doit etre une etiquette non vide', f'{path}.concept'))

        used = q.get('used_sources')
        if not isinstance(used, list) or not used:
            errors.append(error('no_sources', '"used_sources" doit lister au moins une source', f'{path}.used_sources'))
        else:
            for n in used:
                if isinstance(n, bool) or not isinstance(n, int) or not 1 <= n <= passage_count:
                    errors.append(error('bad_source_ref', f'Source inconnue: {n!r} (valides: 1 a {passage_count})', f'{path}.used_sources'))
    return errors
