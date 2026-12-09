# Guide Visuel et Détaillé — Comprendre Toutes les Interfaces d'Athenia

Ce guide explique **simplement et concrètement** comment fonctionne chaque écran d'Athenia :
- **À quoi sert la page**,
- **Ce que l'étudiant peut faire dessus** (fonctionnalités principales),
- **Ce qui se passe en coulisses étape par étape** (Frontend, Auth, Système A, B, C),
- **À quoi ressemble l'écran** grâce à des schémas simples.

---

## Comment les 4 blocs travaillent ensemble (Le grand schéma)

Imagine Athenia comme une équipe de **4 spécialistes** derrière tes écrans :

```mermaid
flowchart TD
    E["Étudiant sur le site (Frontend)"] --> AUTH["1. Auth\nVérifie qui est connecté"]
    E --> A["2. Système A (Documents & RAG)\nLit les PDF, extrait texte/images\net trouve les bons passages"]
    A --> B["3. Système B (IA & Quiz)\nExplique, résume, génère\net corrige les Quiz"]
    B --> C["4. Système C (Intelligence)\nCalcule la maîtrise, crée le plan\nd'étude, gère Minerva, XP et alertes"]
    C --> E
```

| Qui ? | En une phrase simple |
|---|---|
| **Frontend (Toi)** | Ce que l'étudiant voit, clique et lit dans son navigateur. |
| **Auth** | Le gardien : il vérifie l'identité de l'étudiant et garde sa session sécurisée. |
| **Système A** | La bibliothèque intelligente : il stocke les PDF, les lit et retrouve la bonne page en 1 seconde. |
| **Système B** | Le professeur IA : il explique les passages, écrit des résumés, crée des quiz et les corrige. |
| **Système C** | Le coach personnel : il analyse les notes, repère les lacunes, propose un planning et anime la chouette Minerva. |

---

## 1. Page d'Accueil (Vitrine) — `/`

**Le principe :** Donner envie à un nouvel étudiant d'utiliser Athenia avant même qu'il crée un compte.

```text
+-----------------------------------------------------------+
| [ATHENIA]      Comment ça marche   Connexion  [Commencer] |
+-----------------------------------------------------------+
|  "Chaque réponse, tracée jusqu'à la page du cours."       |
|  [ Aperçu interactif : PDF à gauche <-> IA à droite ]     |
|  [ Exemple de courbe de maîtrise et de quiz ]             |
+-----------------------------------------------------------+
```

- **Fonctionnalités principales :**
  - Présentation visuelle du lien entre PDF, Tuteur IA et suivi de maîtrise.
  - Petites démos cliquables directement sur la page (sans avoir besoin de compte).
  - Boutons pour aller sur **Se connecter** (`/login`) ou **Créer un compte** (`/register`).
- **En coulisses :** Aucun appel au backend. Tout est affiché directement par le Frontend. ✅ **Prêt**

---

## 2. Connexion & Inscription — `/login` & `/register`

**Le principe :** Créer un compte étudiant privé ou se reconnecter pour retrouver ses cours et sa progression.

```text
+---------------------------+-------------------------------+
|  PANNEAU NOIR & OR        |   FORMULAIRE BLANC            |
|  [Animation Athenia]      |   [ Continuer avec Google ]   |
|  - Login : Pont Page->IA  |   Prénom / Nom (Inscription)  |
|  - Register : PDF->Plan   |   Email / Date de naissance   |
|                           |   Mot de passe (avec œil)     |
|                           |   [ Bouton Or principal ]     |
+---------------------------+-------------------------------+
```

- **Fonctionnalités principales :**
  - Connexion par email + mot de passe, ou bouton **Continuer avec Google**.
  - Inscription avec Prénom, Nom, Email, Date de naissance, Mot de passe + barre de force du mot de passe + confirmation.
  - Bouton œil pour afficher/masquer le mot de passe et messages d'erreur clairs sous chaque champ.
- **Ce qui se passe étape par étape quand l'étudiant clique sur "Se connecter" :**
  1. Le Frontend demande un jeton de sécurité (`CSRF`) au backend.
  2. Le Frontend envoie l'email et le mot de passe à **Auth**.
  3. **Auth** vérifie le compte dans la base de données et crée un **cookie de session sécurisé** (`sessionid`).
  4. L'étudiant est automatiquement redirigé vers son **Tableau de bord** (`/dashboard`).
- **Statut :** ✅ **Connecté au backend** *(seule la date de naissance est encore gardée dans le navigateur en attendant que le backend ajoute ce champ)*.

---

## 3. Mot de Passe Oublié & Réinitialisation — `/forgot-password` & `/reset-password`

**Le principe :** Permettre à un étudiant qui a perdu son mot de passe de récupérer l'accès à son compte.

- **Ce qui se passe étape par étape :**
  1. L'étudiant tape son email sur `/forgot-password` et clique sur **Envoyer le lien**.
  2. **Auth** génère un lien temporaire sécurisé et l'envoie par email.
  3. L'étudiant clique sur le lien → arrive sur `/reset-password?token=...`.
  4. Il choisit un nouveau mot de passe → **Auth** vérifie le lien et met à jour le compte.
- **Statut :** 🟡 **Backend à créer** (les 2 écrans sont déjà prêts).

---

## 4. Navigation Globale, Recherche Rapide (`⌘K`) & Cloche — *Visible partout*

**Le principe :** Permettre de sauter d'un outil à l'autre sans jamais se perdre.

```text
+------------+----------------------------------------------+
| [ATHENIA]  |  Page actuelle  | [🔍 Chercher ⌘K] | 🔔 | CM |
|------------|----------------------------------------------|
| Dashboard  |                                              |
| Mes Cours  |                                              |
| Documents  |           Écran actif ici                    |
| Workspace  |                                              |
| Quiz       |                                              |
| Analytics  |                                              |
| Carte...   |                                              |
+------------+----------------------------------------------+
```

- **Fonctionnalités principales :**
  - **Menu latéral rétractable** : accès rapide à toutes les sections + bouton **Déconnexion**.
  - **Palette `Ctrl+K` / `⌘K`** : en tapant un mot (ex : *"Backpropagation"*), l'étudiant retrouve instantanément un PDF, un cours, un concept ou une page.
  - **Cloche de notifications** : affiche le nombre de notifications non lues et les 6 dernières alertes sans quitter la page.
- **Qui gère derrière :** **Auth** (profil & déconnexion), **Système A** (liste des PDF), **Système C** (cours, concepts, notifications).
- **Statut :** 🟡 **Partiellement connecté** (Profil & PDF réels ; Cours, Concepts & Cloche en aperçu).

---

## 5. Tableau de Bord (Dashboard) — `/dashboard`

**Le principe :** Le cockpit de l'étudiant. En un coup d'œil, il sait où il en est et quoi faire maintenant.

```text
+-----------------------------------------------------------+
| Bonjour Clara                [+ Importer PDF] [Workspace] |
+-----------------------------------------------------------+
| [📄 4 PDFs]  [🎯 72% Maîtrise]  [⏱ 5.5h/sem]  [📚 14/20]  |
+-----------------------------------------------------------+
| 🦉 Minerva : Niveau 3 · 840 XP · Série de 3 jours 🔥      |
+-----------------------------------------------------------+
| ▶ CONTINUER : Lecture_08.pdf    | 📚 MES COURS (2x2)      |
| 📄 DOCUMENTS RÉCENTS (top 5)    | 🎯 RECOMMANDÉ ENSUITE   |
| 📊 ACTIVITÉ DE LA SEMAINE       | 🏆 DERNIERS SUCCÈS      |
+-----------------------------------------------------------+
```

- **Fonctionnalités principales :**
  - **4 chiffres clés** en haut : nombre de PDF importés, maîtrise globale estimée, temps étudié cette semaine, couverture des notions.
  - **Bandeau Minerva** : résumé rapide de son compagnon, XP, série de jours et badges.
  - **Carte "Continuer"** : reprend le dernier PDF ouvert en 1 clic.
  - **Import rapide** : bouton `+ Importer PDF` sans même aller dans la bibliothèque.
  - **Recommandations du jour** : les 3 actions les plus utiles conseillées par le Système C.
- **Qui gère derrière :** **Système A** (PDF) + **Système C** (stats, cours, recommandations, Minerva).
- **Statut :** 🟡 **Partiellement connecté** (Documents réels ; reste en aperçu).

---

## 6. Bibliothèque de Documents (Upload & Analyse PDF) — `/documents`

**Le principe :** L'endroit où l'étudiant dépose ses cours PDF pour que l'IA puisse les lire et les comprendre.

```mermaid
flowchart LR
    A["1. Étudiant dépose\nun PDF (<= 10 Mo)"] --> B["2. Frontend vérifie\nformat .pdf & taille"]
    B --> C["3. Système A enregistre\nle PDF (statut: pending)"]
    C --> D["4. Système A extrait\ntexte, titres & figures"]
    D --> E["5. Système A découpe\net crée les vecteurs IA"]
    E --> F["6. Statut: PRÊT\nOuvrable dans Workspace"]
```

- **Fonctionnalités principales :**
  - **Glisser-déposer un PDF** (ou cliquer sur Importer) avec barre de progression.
  - **Associer un cours** au PDF (ex : *CS 229*) pour garder sa bibliothèque organisée.
  - **Suivre les 4 étapes d'analyse** en temps réel (*Importé → Extraction → Indexation → Prêt*). Le site rafraîchit automatiquement le statut toutes les 4 secondes.
  - **Actions sur chaque PDF** : Ouvrir dans le Workspace IA, Lancer l'indexation RAG, Télécharger l'original, Voir les détails, Supprimer le document.
  - **Recherche et filtres** : filtrer par nom, par cours ou par statut.
- **Qui gère derrière :** **Système A**.
- **Statut :** ✅ **Majoritairement connecté** (upload, liste, détails, téléchargement et indexation fonctionnent ; manque la suppression `DELETE`, l'association au cours en base et le lancement automatique de l'extraction juste après l'upload).

---

## 7. Mes Cours — `/courses`

**Le principe :** Voir son semestre organisé par matière universitaire plutôt qu'une simple liste de fichiers.

- **Fonctionnalités principales :**
  - Créer un nouveau cours (code, titre, semestre).
  - Voir pour chaque cours : sa moyenne de maîtrise, le nombre de concepts maîtrisés vs total, et la liste des concepts clés avec un badge de couleur (*Élevé / En progrès / Faible / Inconnu*).
  - Cliquer sur un concept pour lancer directement un quiz ciblé ou l'ouvrir dans la Carte des Connaissances.
  - Voir tous les PDF rattachés à ce cours.
- **Qui gère derrière :** **Système C** (cours + maîtrise) + **Système A** (PDF rattachés).
- **Statut :** 🟡 **Backend à créer**.

---

## 8. Espace d'Étude IA (PDF + Tuteur IA + Résumés) — `/workspace` & `/workspace/[id]`

**Le principe :** Étudier activement un PDF avec un assistant IA à côté qui ne "devine" jamais : il répond uniquement à partir du cours et montre la page exacte.

```text
+-----------------------------+-----------------------------+
|  PDF : Lecture_08.pdf       |  TUTEUR IA ATHENIA          |
|  [Sommaire] [Pages] [Zoom]  |  Actions rapides :          |
|                             |  [Expliquer] [Résumer]      |
|  3.2 Produits de Jacobiens  |  [Simplifier] [Fiches]      |
|  -------------------------  |                             |
|  "La multiplication des     |  IA : Le gradient disparaît |
|   [passage surligné]..."    |  car la dérivée sigmoïde    |
|                             |  vaut au max 0.25 [p.12].   |
|  [Outil sélection :         |  [🖼 Figure 3.1 p.12]       |
|   Surligner | Demander IA]  |  [💾 Sauver en résumé]      |
+-----------------------------+-----------------------------+
```

- **Ce qui se passe étape par étape quand l'étudiant pose une question :**
  1. L'étudiant sélectionne un texte dans le PDF (ou écrit sa question) et peut cocher **"Citer Page 12"** pour cibler la page en cours.
  2. Le Frontend envoie la question + l'ID du document.
  3. **Système A** cherche les passages les plus pertinents du PDF (et les figures associées).
  4. **Système B** lit ces passages et rédige une explication claire avec des **citations cliquables** (`[p.12]`).
  5. Si l'étudiant clique sur `[p.12]`, le lecteur PDF à gauche saute immédiatement à la page 12 !
  6. Si l'explication lui plaît, il clique sur **Sauver en résumé** pour la garder dans le tiroir **Résumés sauvegardés**.
- **Autres fonctionnalités :**
  - Surligner des phrases importantes dans le PDF.
  - Bouton **Quiz sur ce document** pour passer directement à la pratique.
- **Statut :** 🟡 **Hybride** (le lecteur PDF, le téléchargement et la recherche de passages du Système A sont déjà réels ; la rédaction par l'IA et la sauvegarde serveur des résumés attendent le Système B).

---

## 9. Quiz : Génération, Passage & Résultats — `/quizzes`, `/quizzes/session`, `/quizzes/results`

**Le principe :** Transformer n'importe quel cours PDF en entraînement sur mesure, corriger automatiquement et mettre à jour le niveau de l'étudiant.

```mermaid
flowchart TD
    A["1. /quizzes (Studio)\nChoisir cours, PDF, notions,\nnombre (5/8/10) et difficulté"] --> B["2. Système B génère le Quiz\nà partir des passages du PDF"]
    B --> C["3. /quizzes/session (Runner)\nChrono, choix A-D, drapeau\nde révision, mode vérif rapide"]
    C --> D["4. Étudiant soumet ses réponses\nSystème B corrige tout"]
    D --> E["5. /quizzes/results\nScore, graphique par concept,\nexplications + pages PDF"]
    D --> F["6. Système B envoie le bilan\nau Système C (maîtrise + XP)"]
```

- **Fonctionnalités principales :**
  - **Studio (`/quizzes`) :** choisir son cours, son PDF, ses notions (ou cliquer *"Cibler mes notions faibles"*), le nombre de questions (`5`, `8`, `10`) et le niveau (*Fondamental, Examen, Recherche*).
  - **Passage (`/quizzes/session`) :** chronomètre, barre de progression, navigation question par question, raccourcis clavier (`A-D`, flèches, `F` pour marquer une question à relire), pause/reprise possible.
  - **Résultats (`/quizzes/results`) :** note finale, graphique de réussite par notion, liste des points forts vs notions à retravailler, correction détaillée de chaque question avec la page exacte du PDF, bouton **Refaire le quiz** et bouton **Ajouter au Plan d'Étude**.
- **Statut :** 🟡 **Backend à créer** (fonctionne actuellement en simulation locale complète).

---

## 10. Historique des Évaluations — `/quizzes/history`

**Le principe :** Retrouver toutes ses anciennes notes et pouvoir rouvrir la correction de n'importe quel quiz passé.

- **Fonctionnalités principales :**
  - 4 compteurs globaux : nombre de quiz passés, score moyen, questions répondues, notions évaluées.
  - Filtres par cours, période (*7 jours, 30 jours, Tout*) et tri (*Plus récent, Meilleur score, Plus bas*).
  - Bouton **Voir la correction** : ouvre une fenêtre avec toutes les questions/réponses et même le détail technique du contrat envoyé du Système B vers le Système C.
- **Qui gère derrière :** **Système B / Système C**.
- **Statut :** 🟡 **Backend à créer**.

---

## 11. Analyses d'Apprentissage (Analytics) — `/analytics`

**Le principe :** Donner une radio honnête et scientifique du niveau de l'étudiant, sans le tromper.

```text
+-----------------------------------------------------------+
| Filtre : [Tous les cours] [CS 229] [MATH 240] [STAT 310]  |
+-----------------------------------------------------------+
| 🟢 Élevé (6) | 🟡 En progrès (5) | 🔴 Faible (3) | ⚪ Inconnu (6) |
+-----------------------------------------------------------+
| 📈 Évolution sur 6 semaines  | 🎯 Précision vs Preuves    |
|                              | (Combien de fois testé ?)  |
+-----------------------------------------------------------+
| Tableau triable de chaque notion + Temps étudié par jour  |
+-----------------------------------------------------------+
```

- **La règle d'honnêteté d'Athenia :** Si l'étudiant a répondu à **moins de 3 questions** sur une notion, Athenia affiche **Inconnu** (pas assez de preuves pour dire s'il maîtrise ou non).
- **Fonctionnalités principales :**
  - Cliquer sur une catégorie (*Faible*, *Inconnu*, etc.) filtre instantanément le tableau.
  - Voir la courbe de progression semaine après semaine.
  - Lancer directement un quiz de diagnostic ou de révision depuis n'importe quelle ligne du tableau.
- **Qui gère derrière :** **Système C**.
- **Statut :** 🟡 **Backend à créer**.

---

## 12. Carte des Connaissances (Knowledge Map) — `/knowledge-map`

**Le principe :** Visualiser ses cours comme une **carte d'étoiles** où chaque notion est reliée aux autres, même entre deux matières différentes.

- **Fonctionnalités principales :**
  - Zoomer, se déplacer et filtrer la carte par cours ou par niveau de maîtrise.
  - Chercher une notion précise pour centrer la carte dessus.
  - Cliquer sur un nœud ouvre le **panneau Inspecteur** : score, nombre d'observations, historique récent, notions liées, **ponts entre cours** (ex : le lien entre *Backpropagation* en IA et *Jacobien* en Maths), et boutons pour lancer un quiz ou réviser le cours.
  - Les nœuds en **cercle pointillé** représentent les notions encore non évaluées.
- **Qui gère derrière :** **Système C**.
- **Statut :** 🟡 **Backend à créer**.

---

## 13. Plan d'Étude — `/study-plan`

**Le principe :** Transformer les lacunes repérées par Athenia en un **planning concret et réalisable** pour la semaine.

- **Fonctionnalités principales :**
  - Liste des activités recommandées par ordre de priorité (*Haute*, *Moyenne*, *Diagnostic*) avec la durée estimée (ex : 20 min) et la raison précise (ex : *"Précision à 42% sur 5 essais"*).
  - **Actions sur chaque carte :**
    - **Démarrer** → ouvre directement le bon quiz ou le bon PDF.
    - **Marquer terminé** → met à jour la progression de la semaine.
    - **Reporter à demain (Snooze)** → décale sans culpabiliser.
  - **Ajouter un créneau personnalisé** : l'étudiant peut ajouter ses propres sessions d'étude.
  - **Barre latérale :** objectifs hebdomadaires à cocher + objectifs de maîtrise (ex : *passer de 42% à 75%*).
- **Qui gère derrière :** **Système C**.
- **Statut :** 🟡 **Backend à créer** (actions sauvegardées localement pour l'instant).

---

## 14. Gamification & Compagnon Minerva — `/gamification`

**Le principe :** Rendre la régularité agréable grâce à une chouette compagne (Minerva) qui évolue uniquement avec les **vrais efforts** d'étude.

```text
+-----------------------------------------------------------+
|  🦉 MINERVA — Niveau 3 (Chouette Érudite)                 |
|  Barre XP : ████████░░  840 / 1000 XP                     |
|  Énergie 82%  ·  Joie 88%  ·  Focus 91%                   |
|  [Étudier ensemble] [Entraîner focus] [Repos] [Célébrer]  |
+-----------------------------------------------------------+
|  🔥 Série : 3 jours (Record : 11) · Lun Mar Mer Jeu Ven   |
|  🏅 Badges (8 au total) : Régularité, Quiz, Maîtrise...   |
+-----------------------------------------------------------+
```

- **Fonctionnalités principales :**
  - **Évolution en 5 niveaux** de Minerva (du niveau 1 au niveau 5) en gagnant des XP lors des quiz, séances d'étude et objectifs quotidiens.
  - **Interactions avec Minerva** : 4 actions qui font varier son énergie, sa joie et son focus (sans tricher sur les XP).
  - **Série de jours (Streak)** : suivi de l'objectif quotidien de minutes étudiées sur la semaine (Lun–Dim).
  - **Galerie de badges** : 8 succès filtrables par catégorie, avec barre de progression pour ceux qui ne sont pas encore débloqués.
- **Qui gère derrière :** **Système C**.
- **Statut :** 🟡 **Backend à créer**.

---

## 15. Centre de Notifications — `/notifications`

**Le principe :** Ne rater aucune information importante sur sa progression.

- **Types d'alertes gérés (9 catégories) :** résultat de quiz, nouvelle recommandation, rappel d'étude, gain d'XP, passage de niveau, badge débloqué, record de série, message de Minerva, info générale.
- **Fonctionnalités principales :**
  - Filtrer par onglet (*Toutes, Non lues, Récompenses, Étude*) ou par catégorie.
  - Marquer une notification comme lue/non lue, ou tout marquer comme lu en 1 clic.
  - Cliquer sur une notification emmène directement sur la bonne page (ex : les résultats du quiz).
- **Qui gère derrière :** **Système C** (déclenché par A et B).
- **Statut :** 🟡 **Backend à créer**.

---

## 16. Profil & Paramètres — `/profile` & `/settings`

**Le principe :** Personnaliser son compte, consulter son bilan pédagogique et régler le comportement de l'application.

- **Sur `/profile` :**
  - **Résumé pédagogique :** nombre d'évaluations, moyenne, notions maîtrisées vs faibles.
  - **Identité du compte :** modifier prénom, nom et email.
  - **Profil académique :** date de naissance, filière, université, semestre.
  - **Sécurité :** changer son mot de passe ou se déconnecter.
- **Sur `/settings` :**
  - Régler ses préférences d'étude : toujours citer les pages, activer les alertes de faible maîtrise, résumé hebdomadaire, objectif d'heures par semaine, nombre de questions par défaut dans les quiz.
  - Voir le tableau technique de ce qui est déjà connecté au backend Django.
- **Qui gère derrière :** **Auth** (identité & mot de passe) + **Système C** (bilan pédagogique & préférences).
- **Statut :** 🟡 **Partiellement connecté** (affichage du compte & déconnexion en réel ; sauvegarde des modifications & mot de passe à brancher).

---

## En résumé : Où en est chaque partie aujourd'hui ?

| État | Pages |
|---|---|
| ✅ **Déjà connecté au vrai backend** | Accueil (`/`), Connexion (`/login`), Inscription (`/register`), Bibliothèque PDF (`/documents` sauf suppression), Sélecteur Workspace (`/workspace`) |
| 🟡 **À moitié connecté (réel + aperçu)** | Barre globale (`⌘K` & Cloche), Dashboard (`/dashboard`), Espace IA (`/workspace/[id]`), Profil (`/profile`) |
| ⏳ **Prêt côté Frontend, attend le Backend (B & C)** | Cours, Quiz (Centre / Session / Résultats / Historique), Analytics, Carte des Connaissances, Plan d'Étude, Gamification, Notifications, Paramètres, Mot de passe oublié |
