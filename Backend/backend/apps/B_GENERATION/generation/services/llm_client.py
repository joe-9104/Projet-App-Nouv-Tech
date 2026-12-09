"""Client LLM interchangeable pour le System B.

Fournisseur choisi par variable d'environnement (rien a modifier dans settings.py) :

    GENERATION_LLM_PROVIDER = fake (defaut) | ollama | gemini | anthropic | openai | openai_compatible
    GENERATION_LLM_MODEL    = nom du modele (facultatif, sauf openai_compatible)
    GENERATION_LLM_BASE_URL = adresse du serveur (ollama / openai_compatible)
    GEMINI_API_KEY / ANTHROPIC_API_KEY / OPENAI_API_KEY / GENERATION_LLM_API_KEY = cle API (jamais dans Git)

ollama : modele local gratuit, sans cle ni quota (https://ollama.com).
openai_compatible : tout service qui parle comme OpenAI (Groq, OpenRouter, LM Studio, Mistral...).

Seule la bibliotheque standard est utilisee : aucune installation supplementaire.
"""
import json
import os
import re
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path

from django.conf import settings


# Fichier local facultatif (ignore par Git) : apps/B_GENERATION/.env.b
LOCAL_ENV_FILE = Path(__file__).resolve().parents[2] / '.env.b'


def load_local_env(path=LOCAL_ENV_FILE):
    """Charge GENERATION_LLM_PROVIDER, GEMINI_API_KEY... depuis .env.b s'il existe.

    Les variables deja definies dans le terminal restent prioritaires.
    Renvoie True si un fichier a ete lu.
    """
    try:
        from dotenv import load_dotenv
    except ImportError:
        return False
    if not Path(path).is_file():
        return False
    return load_dotenv(path, override=False)


load_local_env()


class LLMError(Exception):
    """Erreur d'appel au LLM (reseau, cle manquante, reponse illisible)."""

    def __init__(self, message, status=None):
        super().__init__(message)
        self.status = status  # code HTTP si l'erreur vient du serveur du LLM


@dataclass
class LLMResponse:
    text: str
    model: str


def _post_json(url, headers, payload, timeout=60):
    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode('utf-8'),
        # Certains services (derriere Cloudflare) refusent le User-Agent par defaut de Python
        headers={'Content-Type': 'application/json', 'User-Agent': 'learning-platform-system-b/1.0', **headers},
        method='POST',
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return json.loads(response.read().decode('utf-8'))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode('utf-8', errors='replace')[:300]
        raise LLMError(f'HTTP {exc.code}: {detail}', status=exc.code) from exc
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
        raise LLMError(f'Appel LLM impossible: {exc}') from exc


# Erreurs temporaires cote serveur : on reessaie apres une courte pause
RETRYABLE_STATUS = {429, 500, 502, 503, 504}
RETRY_DELAYS = (2, 5, 10)  # secondes entre les essais


def _post_json_with_retry(url, headers, payload, timeout=60):
    """Comme _post_json, avec quelques nouvelles tentatives si le LLM est surcharge (503, 429...)."""
    delays = iter(RETRY_DELAYS)
    while True:
        try:
            return _post_json(url, headers, payload, timeout=timeout)
        except LLMError as exc:
            delay = next(delays, None)
            if exc.status not in RETRYABLE_STATUS or delay is None:
                raise
            time.sleep(delay)


def _config(name, default=''):
    return getattr(settings, name, None) or os.environ.get(name, default)


class FakeLLMClient:
    """LLM de test : reponses valides, sans reseau, a partir des tags [S<n>] et des lignes machine du prompt."""

    model_name = 'fake-llm'

    def generate(self, system, user):
        if 'NOMBRE_DE_QUESTIONS:' in user:
            return LLMResponse(text=json.dumps(self._quiz(user)), model=self.model_name)
        tags = sorted({int(n) for n in re.findall(r'\[S(\d+)\]', user)})
        used = tags[:2]
        refs = ' '.join(f'[S{n}]' for n in used)
        return LLMResponse(
            text=json.dumps({
                'insufficient_context': False,
                'title': 'Resume de test',
                'body': f'Ceci est une reponse de test generee sans vrai LLM, basee sur le contexte {refs}.',
                'used_sources': used,
            }),
            model=self.model_name,
        )

    @staticmethod
    def _quiz(user):
        def field(name, default):
            m = re.search(rf'^{name}: (.+)$', user, re.MULTILINE)
            return m.group(1).strip() if m else default

        n = int(field('NOMBRE_DE_QUESTIONS', '5'))
        qtype = field('TYPE_DE_QUESTION', 'single')
        formats = [f.strip() for f in field('FORMATS_AUTORISES', 'single-qcm').split(',')]
        difficulty = field('DIFFICULTE', 'medium')
        weak = re.findall(r'^CONCEPT_FAIBLE: (.+)$', user, re.MULTILINE)
        questions = []
        for i in range(1, n + 1):
            concept = weak[(i - 1) % len(weak)] if weak and i <= max(1, round(n * 0.6)) else f'Notion {i}'
            correct = [True] if qtype == 'single' else [True, True]
            flags = correct + [False] * (4 - len(correct))
            fmt = formats[(i - 1) % len(formats)]
            questions.append({
                'text': f'Question de test numero {i} sur {concept} ?',
                'type': qtype,
                'format': fmt,
                'context': '' if fmt == 'single-qcm' else f'I. Affirmation A\nII. Affirmation B\nIII. Affirmation C (question {i})',
                'choices': [{'text': f'Proposition {k} de la question {i}', 'is_correct': f} for k, f in enumerate(flags, start=1)],
                'explanation': f'Explication de test pour la question {i}, fondee sur le cours [S1].',
                'concept': concept,
                'difficulty': difficulty,
                'used_sources': [1],
            })
        return {'insufficient_context': False, 'title': 'QCM de test', 'questions': questions}


class GeminiClient:
    """Google Gemini via l'API REST generateContent (cle creee dans Google AI Studio)."""

    base_url = 'https://generativelanguage.googleapis.com/v1beta/models'

    def __init__(self):
        self.api_key = _config('GEMINI_API_KEY') or _config('GOOGLE_API_KEY')
        self.model_name = _config('GENERATION_LLM_MODEL', 'gemini-3.8-flash')
        if not self.api_key:
            raise LLMError('GEMINI_API_KEY est manquante')

    def generate(self, system, user):
        data = _post_json_with_retry(
            f'{self.base_url}/{self.model_name}:generateContent',
            {'x-goog-api-key': self.api_key},
            {
                'systemInstruction': {'parts': [{'text': system}]},
                'contents': [{'role': 'user', 'parts': [{'text': user}]}],
                'generationConfig': {
                    'temperature': 0.3,
                    'responseMimeType': 'application/json',
                },
            },
            timeout=90,
        )
        try:
            parts = data['candidates'][0]['content']['parts']
            text = ''.join(p.get('text', '') for p in parts)
        except (KeyError, IndexError, TypeError) as exc:
            reason = (data.get('promptFeedback') or {}).get('blockReason') if isinstance(data, dict) else None
            raise LLMError(f'Reponse Gemini vide ou bloquee ({reason or "inconnue"})') from exc
        return LLMResponse(text=text, model=self.model_name)


class AnthropicClient:
    url = 'https://api.anthropic.com/v1/messages'

    def __init__(self):
        self.api_key = _config('ANTHROPIC_API_KEY')
        self.model_name = _config('GENERATION_LLM_MODEL', 'claude-sonnet-5-5')
        if not self.api_key:
            raise LLMError('ANTHROPIC_API_KEY est manquante')

    def generate(self, system, user):
        data = _post_json_with_retry(
            self.url,
            {'x-api-key': self.api_key, 'anthropic-version': '2023-06-01'},
            {
                'model': self.model_name,
                'max_tokens': 2000,
                'system': system,
                'messages': [{'role': 'user', 'content': user}],
            },
        )
        try:
            text = ''.join(b['text'] for b in data['content'] if b.get('type') == 'text')
        except (KeyError, TypeError) as exc:
            raise LLMError('Reponse Anthropic inattendue') from exc
        return LLMResponse(text=text, model=self.model_name)


class OpenAIClient:
    url = 'https://api.openai.com/v1/chat/completions'

    def __init__(self):
        self.api_key = _config('OPENAI_API_KEY')
        self.model_name = _config('GENERATION_LLM_MODEL', 'gpt-4o-mini')
        if not self.api_key:
            raise LLMError('OPENAI_API_KEY est manquante')

    def generate(self, system, user):
        data = _post_json_with_retry(
            self.url,
            {'Authorization': f'Bearer {self.api_key}'},
            {
                'model': self.model_name,
                'messages': [
                    {'role': 'system', 'content': system},
                    {'role': 'user', 'content': user},
                ],
            },
        )
        try:
            text = data['choices'][0]['message']['content']
        except (KeyError, IndexError, TypeError) as exc:
            raise LLMError('Reponse OpenAI inattendue') from exc
        return LLMResponse(text=text, model=self.model_name)


class OpenAICompatibleClient:
    """Tout serveur compatible avec l'API OpenAI /chat/completions."""

    default_base_url = ''
    default_model = ''
    requires_key = True
    timeout = 90

    def __init__(self):
        self.base_url = (_config('GENERATION_LLM_BASE_URL') or self.default_base_url).rstrip('/')
        self.model_name = _config('GENERATION_LLM_MODEL', self.default_model)
        self.api_key = _config('GENERATION_LLM_API_KEY')
        if not self.base_url:
            raise LLMError('GENERATION_LLM_BASE_URL est manquante')
        if not self.model_name:
            raise LLMError('GENERATION_LLM_MODEL est manquante')
        if self.requires_key and not self.api_key:
            raise LLMError('GENERATION_LLM_API_KEY est manquante')

    def generate(self, system, user):
        headers = {'Authorization': f'Bearer {self.api_key}'} if self.api_key else {}
        data = _post_json_with_retry(
            f'{self.base_url}/chat/completions',
            headers,
            {
                'model': self.model_name,
                'temperature': 0.3,
                'messages': [
                    {'role': 'system', 'content': system},
                    {'role': 'user', 'content': user},
                ],
            },
            timeout=self.timeout,
        )
        try:
            text = data['choices'][0]['message']['content'] or ''
        except (KeyError, IndexError, TypeError) as exc:
            raise LLMError('Reponse du serveur LLM inattendue') from exc
        return LLMResponse(text=text, model=self.model_name)


class OllamaClient(OpenAICompatibleClient):
    """Modele local gratuit via Ollama : pas de cle, pas de quota (lent sans carte graphique)."""

    default_base_url = 'http://localhost:11434/v1'
    default_model = 'llama3.2'
    requires_key = False
    timeout = 300


PROVIDERS = {
    'fake': FakeLLMClient,
    'ollama': OllamaClient,
    'openai_compatible': OpenAICompatibleClient,
    'gemini': GeminiClient,
    'anthropic': AnthropicClient,
    'openai': OpenAIClient,
}


def get_llm_client():
    name = _config('GENERATION_LLM_PROVIDER', 'fake').lower()
    try:
        return PROVIDERS[name]()
    except KeyError:
        raise LLMError(f'Fournisseur LLM inconnu: {name!r} (choisir parmi {sorted(PROVIDERS)})')
