# LearnAI

LearnAI est une plateforme d'aide à l'apprentissage. Elle permet à un étudiant d'importer ses supports de cours, d'en rechercher le contenu, de générer des résumés, des explications et des quiz, puis de suivre sa maîtrise des concepts et de recevoir des recommandations.

## Fonctionnalités

- Création de compte, connexion et gestion de session Django ; connexion Google configurable.
- Import de PDF, extraction structurée, conservation des figures, indexation et recherche de passages pertinents.
- Génération contextualisée de résumés, d'explications et de QCM.
- Soumission et correction des quiz côté serveur, avec historique des tentatives.
- Transmission des résultats vers le modèle de l'apprenant, estimation de maîtrise par concept et recommandations explicables.

## Architecture

~~~mermaid
flowchart LR
    E[Étudiant] --> F[Frontend Next.js]
    F -->|/api/*, session et CSRF| P[Proxy Next.js]
    P --> D[API Django REST Framework]
    D --> A[Système A : documents et RAG]
    D --> B[Système B : génération et quiz]
    D --> C[Système C : profil et recommandations]
    A --> DB[(PostgreSQL + pgvector)]
    B --> DB
    C --> DB
    B --> LLM[Fournisseur LLM]
~~~

| Partie | Technologies et responsabilité |
|---|---|
| Frontend | Next.js, React, TypeScript ; interface web et proxy same-origin pour /api/* |
| Backend | Python 3.13, Django 5.2, Django REST Framework ; API et logique métier |
| Système A | Extraction de PDF, segments de cours, figures et recherche vectorielle |
| Système B | Génération de contenus et de quiz, correction et historique |
| Système C | Concepts, observations d'apprentissage, estimation de maîtrise et recommandations |
| Données | PostgreSQL avec l'extension pgvector pour le parcours complet |

## Prérequis

- Node.js compatible avec Next.js 16 et npm.
- Python 3.13.
- PostgreSQL avec pgvector pour le parcours complet documents/RAG.
- uv pour utiliser le script local de développement fourni.
- Un fournisseur LLM configuré pour la génération réelle. Le fournisseur fake permet de lancer des scénarios de démonstration sans appeler de service LLM.

## Démarrage local complet

### 1. Préparer PostgreSQL

Créez une base de données et un utilisateur PostgreSQL, puis vérifiez que le serveur accepte les connexions. Les migrations activent pgvector si l'extension est installée et que l'utilisateur de base dispose des droits nécessaires.

### 2. Configurer et lancer le backend

Depuis Backend/backend, créez un fichier .env contenant les paramètres minimaux de connexion :

~~~dotenv
DB_NAME=LearnAI
DB_USER=LearnAI
DB_PASSWORD=change-me
DB_HOST=127.0.0.1
DB_PORT=5432
DJANGO_SECRET_KEY=replace-with-a-local-secret
DJANGO_ALLOWED_HOSTS=127.0.0.1,localhost,testserver
~~~

Installez les dépendances et démarrez Django :

~~~bash
cd Backend/backend
python -m venv .venv
~~~

Activez l'environnement virtuel, puis exécutez :

~~~bash
pip install -r ../requirements.txt
python manage.py migrate
python manage.py runserver 127.0.0.1:8000
~~~

Sous Windows PowerShell, l'activation se fait avec :

~~~powershell
.\.venv\Scripts\Activate.ps1
~~~

Pour autoriser l'authentification Google, ajoutez GOOGLE_OAUTH_CLIENT_ID au fichier .env. Pour utiliser un fournisseur LLM réel, configurez les variables correspondantes : par exemple GENERATION_LLM_PROVIDER=gemini et GEMINI_API_KEY, GENERATION_LLM_PROVIDER=openai et OPENAI_API_KEY, ou GENERATION_LLM_PROVIDER=ollama avec Ollama disponible localement. En l'absence de configuration, System B utilise fake par défaut.

### 3. Configurer et lancer le frontend

Dans un second terminal :

~~~bash
cd Frontend
npm ci
~~~

Copiez Frontend/.env.example vers .env.local. Pour un backend lancé sur l'adresse par défaut, les valeurs sont :

~~~dotenv
NEXT_PUBLIC_API_URL=/api
BACKEND_URL=http://127.0.0.1:8000
NEXT_PUBLIC_GOOGLE_CLIENT_ID=
~~~

Puis démarrez Next.js :

~~~bash
npm run dev
~~~

Ouvrez http://localhost:3000. Les appels /api/* passent par le proxy Next.js vers Django. Cette configuration conserve le fonctionnement des cookies de session et du jeton CSRF sans configuration CORS supplémentaire.

### Développement ciblé avec SQLite

Pour lancer rapidement le backend local avec SQLite, le dépôt fournit un script PowerShell :

~~~powershell
cd Frontend
.\scripts\run-django-dev.ps1
~~~

Le script installe les dépendances nécessaires à ce mode et lance Django sur 127.0.0.1:8000. SQLite sert aux développements locaux ciblés ; PostgreSQL avec pgvector reste nécessaire pour valider le parcours vectoriel complet.

## API principale

Toutes les routes métier nécessitent une session authentifiée, sauf les routes publiques d'authentification.

| Préfixe | Système | Principales opérations |
|---|---|---|
| /api/auth/ | Authentification | Inscription, connexion, déconnexion, identité, mots de passe, Google et CSRF |
| /api/documents/ | A | Import et consultation de documents, fichier PDF, figures, indexation et recherche |
| /api/generation/requests/ | B | Création et consultation de demandes de résumé ou d'explication |
| /api/quizzes/ | B | Génération, consultation, soumission, correction et historique des quiz |
| /api/learning/ | C | Profil de maîtrise et recommandations |

Les contrats B--C et des exemples de parcours sont documentés dans [INTEGRATION_SYSTEM_C.md](Backend/backend/apps/B_GENERATION/INTEGRATION_SYSTEM_C.md) et [INTEGRATION_FRONTEND.md](Backend/backend/apps/B_GENERATION/INTEGRATION_FRONTEND.md). Le code des routes Django reste la référence pour les endpoints disponibles.

## Tests et qualité

Les tests backend sont répartis dans les applications d'authentification, de documents, de génération, de quiz et de modèle de l'apprenant. Depuis Backend/backend, ils peuvent être lancés avec :

~~~bash
python manage.py test
~~~

Le frontend fournit des scripts npm pour le lint et la compilation de production :

~~~bash
cd Frontend
npm run lint
npm run build
~~~

## Structure du dépôt

~~~text
Backend/
  backend/
    apps/
      authentication/       Authentification et sessions
      A_RAG/                Documents, extraction et recherche
      B_GENERATION/         Génération, quiz et correction
      C_LEARNER/            Profil, observations et recommandations
Frontend/
  app/                      Routes Next.js
  components/               Composants d'interface
  features/                 Clients API et logique par domaine
Rapport/                     Rapport LaTeX du projet
~~~