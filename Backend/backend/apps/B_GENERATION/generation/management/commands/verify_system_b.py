"""Verification de bout en bout de System B, avec la configuration reelle (LLM, recherche, base).

    python manage.py verify_system_b               # utilisateur temporaire, supprime a la fin
    python manage.py verify_system_b --show        # affiche aussi les QCM (bonnes reponses marquees *) pour relecture
    python manage.py verify_system_b --fake        # force le LLM factice (aucun appel reseau)
    python manage.py verify_system_b --username X --document-id <uuid>   # avec un vrai cours de System A

Chaque controle affiche PASS, WARN (a regarder a l'oeil) ou FAIL. Le code de sortie est non nul s'il y a un FAIL.
Ce qui est cree par la commande (demandes, quiz, tentatives) est supprime a la fin.
"""
import re
import uuid
from io import StringIO

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test.utils import override_settings

OFFICIAL_TIME = re.compile(r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$')


def official_payload_errors(p):
    """Memes regles que le schema Zod du frontend (types/system-b-to-c.ts)."""
    errors = []
    for key in ('user_id', 'activity_id', 'document_id'):
        if not isinstance(p.get(key), str) or not p.get(key):
            errors.append(f'{key} doit etre un texte non vide')
    if p.get('activity_type') != 'QCM':
        errors.append('activity_type doit valoir "QCM"')
    if not isinstance(p.get('score'), (int, float)) or not 0 <= p['score'] <= 100:
        errors.append('score doit etre entre 0 et 100')
    total = p.get('total_questions')
    if not isinstance(total, int) or total < 1:
        errors.append('total_questions doit etre un entier >= 1')
    if not OFFICIAL_TIME.match(str(p.get('completed_at', ''))):
        errors.append('completed_at doit etre un ISO 8601 UTC (...Z)')
    answers = p.get('answers') or []
    if not answers or (isinstance(total, int) and len(answers) > total):
        errors.append('answers doit contenir entre 1 et total_questions elements')
    for a in answers:
        if not (a.get('question_id') and a.get('concept_id')):
            errors.append('question_id et concept_id sont obligatoires')
        if not isinstance(a.get('is_correct'), bool):
            errors.append('is_correct doit etre un booleen')
        if not (a.get('points_max', 0) > 0 and 0 <= a.get('points_obtained', -1) <= a.get('points_max', 0)):
            errors.append('points_obtained / points_max invalides')
    return errors


class Command(BaseCommand):
    help = 'Verifie System B de bout en bout (resume, explication, QCM, correction, profil, QCM adaptatif).'

    def add_arguments(self, parser):
        parser.add_argument('--show', action='store_true', help='Affiche les QCM generes pour relecture humaine')
        parser.add_argument('--fake', action='store_true', help='Force le LLM factice (sans reseau)')
        parser.add_argument('--username', help='Utilisateur existant (pour un cours reel de System A)')
        parser.add_argument('--document-id', help='Document (cours) a utiliser, appartenant a --username')
        parser.add_argument('--questions', type=int, default=3, help='Nombre de questions par QCM (defaut 3)')

    # ----------------------------------------------------------------- affichage
    def report(self, status, name, detail=''):
        self.counts[status] += 1
        style = {'PASS': self.style.SUCCESS, 'WARN': self.style.WARNING, 'FAIL': self.style.ERROR}[status]
        self.stdout.write(style(f'[{status}]') + f' {name}' + (f' : {detail}' if detail else ''))

    def expect(self, ok, name, detail='', warn_only=False):
        self.report('PASS' if ok else ('WARN' if warn_only else 'FAIL'), name, detail)
        return ok

    # ----------------------------------------------------------------- parcours
    def handle(self, *args, **options):
        from rest_framework.test import APIClient

        self.counts = {'PASS': 0, 'WARN': 0, 'FAIL': 0}
        self.options = options
        User = get_user_model()
        self.created_users, self.created_requests = [], []
        overrides = {'ALLOWED_HOSTS': ['*']}
        if options['fake']:
            overrides['GENERATION_LLM_PROVIDER'] = 'fake'
        try:
            with override_settings(**overrides):
                self.run_checks(APIClient, User)
        finally:
            self.cleanup()
        self.stdout.write('')
        self.stdout.write(f"Resultat : {self.counts['PASS']} PASS, {self.counts['WARN']} WARN, {self.counts['FAIL']} FAIL")
        if self.counts['FAIL']:
            raise CommandError('Des controles ont echoue : voir les lignes [FAIL] ci-dessus.')

    def run_checks(self, APIClient, User):
        from apps.B_GENERATION.generation.services.llm_client import _config
        from apps.B_GENERATION.generation.services.retrievers import DEFAULT_RETRIEVER
        options = self.options

        # ---- utilisateur et cours
        if options['username']:
            user = User.objects.filter(**{User.USERNAME_FIELD: options['username']}).first()
            if not user:
                raise CommandError(f"Utilisateur introuvable : {options['username']}")
        else:
            user = User.objects.create_user(f'verify_b_{uuid.uuid4().hex[:8]}', password=uuid.uuid4().hex)
            self.created_users.append(user)
        other = User.objects.create_user(f'verify_b_other_{uuid.uuid4().hex[:8]}', password=uuid.uuid4().hex)
        self.created_users.append(other)

        retriever = _config('GENERATION_RETRIEVER', DEFAULT_RETRIEVER)
        scope = {}
        document_id = options['document_id']
        if 'ARagLightRetriever' in retriever and not document_id:
            from apps.A_RAG.documents.models import Document
            call_command('seed_demo_course', username=user.get_username(), stdout=StringIO())
            document_id = str(Document.objects.filter(owner=user).order_by('-created_at').first().id)
        if 'ARagRetriever' in retriever and not options['document_id']:
            raise CommandError('Avec ARagRetriever, indiquez --username et --document-id (un cours indexe par System A).')
        if document_id:
            scope = {'document_ids': [document_id]}

        provider = 'fake (force)' if options['fake'] else _config('GENERATION_LLM_PROVIDER', 'fake')
        model = '' if provider.startswith('fake') else _config('GENERATION_LLM_MODEL', '(defaut du fournisseur)')
        self.stdout.write(f'Configuration : LLM={provider} {model} | recherche={retriever.rsplit(".", 1)[-1]} | base={connection.vendor}')
        self.stdout.write(f"Utilisateur : {user.get_username()}" + (f' | cours : {document_id}' if document_id else ' | cours : (aucun document)'))
        self.stdout.write('')

        # ---- 01-02 configuration
        pending = MigrationExecutor(connection).migration_plan(MigrationExecutor(connection).loader.graph.leaf_nodes())
        self.expect(not pending, '01 Migrations appliquees', f'{len(pending)} en attente (lancez migrate)' if pending else '')
        client, other_client = APIClient(), APIClient()
        client.force_authenticate(user)
        other_client.force_authenticate(other)

        from apps.B_GENERATION.generation.models import GenerationRequest
        from apps.B_GENERATION.quizzes.models import QuizActivity

        def post(url, data):
            res = client.post(url, data, format='json')
            if res.status_code == 201 and isinstance(res.data, dict):
                request_id = res.data.get('request_id') or (res.data.get('id') if url.startswith('/api/generation/') else None)
                if request_id:
                    self.created_requests.append(request_id)
            return res

        is_fake = provider.startswith('fake')

        # ---- 02-05 resume, explication, hors cours
        summary = post('/api/generation/requests/', {'kind': 'summary', 'query': 'les graphes', 'scope': scope})
        data = summary.data if summary.status_code == 201 else {}
        content = (data.get('content') or {})
        ok = data.get('status') == 'succeeded' and content.get('sources')
        self.expect(ok, '02 Resume genere avec sources', f"statut={data.get('status')}, {len(content.get('sources', []))} source(s)")
        if ok:
            tags = set(re.findall(r'\[S(\d+)\]', content['body']))
            known = {s['tag'][1:] for s in content['sources']}
            self.expect(bool(tags) and tags <= {str(i) for i in range(1, 11)}, '03 Le resume cite ses sources [S#]', f'tags cites : {sorted(tags)}', warn_only=True)
            if self.options['show']:
                self.stdout.write(f"    Resume : {content['body'][:400]}")
        explanation = post('/api/generation/requests/', {'kind': 'explanation', 'query': 'expliquer le parcours en largeur', 'scope': scope})
        self.expect(explanation.data.get('status') == 'succeeded', '04 Explication generee', f"statut={explanation.data.get('status')}")
        off = post('/api/generation/requests/', {'kind': 'summary', 'query': 'la photosynthese des plantes', 'scope': scope})
        if is_fake:
            self.report('PASS', "05 Question hors cours", "non applicable avec le LLM factice (il ne juge pas le contexte)")
        else:
            refused = off.data.get('status') == 'insufficient_context'
            self.expect(refused, "05 Question hors cours : le systeme n'invente pas",
                       f"statut={off.data.get('status')}" + ('' if refused else ' : le modele a repondu malgre un contexte sans rapport, a verifier'),
                       warn_only=True)

        # ---- 06-10 QCM initial
        n = options['questions']
        base = {'query': 'les graphes', 'scope': scope, 'num_questions': n}
        quiz_res = post('/api/quizzes/generate/', base)
        d = quiz_res.data if quiz_res.status_code == 201 else {}
        quiz = d.get('quiz') or {}
        self.expect(d.get('status') == 'succeeded' and len(quiz.get('questions', [])) == n, f'06 QCM genere ({n} questions)',
                   f"statut={d.get('status')}, {len(quiz.get('questions', []))} question(s), tentatives LLM={d.get('attempts')}")
        if not quiz:
            self.report('FAIL', '--', 'QCM absent : les controles suivants sont impossibles')
            return
        first_time = d.get('profile_used', {}).get('is_first_time')
        if first_time:
            self.expect(d['mode'] == 'initial', '07 Premiere fois sur le cours : QCM general', f"mode={d['mode']}")
        else:
            self.report('WARN', '07 Historique existant sur ce cours', 'le test "premiere fois" est ignore')
        activity = QuizActivity.objects.get(pk=quiz['id'])
        problems = []
        for q in activity.questions.prefetch_related('choices', 'sources'):
            choices = list(q.choices.all())
            correct = [c for c in choices if c.is_correct]
            texts = {c.text.strip().lower() for c in choices}
            if not 3 <= len(choices) <= 5 or len(texts) != len(choices):
                problems.append(f'Q{q.position}: propositions invalides')
            if (q.question_type == 'single' and len(correct) != 1) or not correct or len(correct) == len(choices):
                problems.append(f'Q{q.position}: bonnes reponses incoherentes')
            if not q.explanation.strip() or not q.concept_label.strip():
                problems.append(f'Q{q.position}: explication ou concept vide')
            if not q.sources.exists():
                problems.append(f'Q{q.position}: aucune source')
        self.expect(not problems, '08 Structure des questions (propositions, bonnes reponses, explication, concept, sources)', '; '.join(problems))
        import json as _json
        dumped = _json.dumps(quiz)
        leaked = '"is_correct"' in dumped or '"explanation"' in dumped
        self.expect(not leaked, '09 Aucune bonne reponse ni explication visible avant de repondre')
        concepts = [q['concept'] for q in quiz['questions']]
        self.report('PASS', '10 Concepts testes', ', '.join(sorted(set(concepts))) + ' (a verifier : dans la langue du cours)')
        if options['show']:
            self.show_quiz(activity)

        # ---- 11-13 reponses fausses, contrat officiel, historique, profil
        wrong = {str(q.id): str(q.choices.filter(is_correct=False).first().id) for q in activity.questions.all()}
        sub = client.post(f"/api/quizzes/{quiz['id']}/submit/", {'answers': wrong}, format='json')
        sd = sub.data if sub.status_code == 201 else {}
        self.expect(sub.status_code == 201 and sd.get('score') == 0.0 and sd.get('attempt_number') == 1, '11 Correction (toutes fausses -> 0 %)', f"HTTP {sub.status_code}, score={sd.get('score')}")
        errs = official_payload_errors(sd) if sd else ['pas de reponse']
        self.expect(not errs, '12 Contrat officiel B -> C (page 19) valide', '; '.join(errs))
        history = client.get('/api/quizzes/history/').data
        detail = client.get(f"/api/quizzes/attempts/{sd.get('attempt_id')}/").data if sd else {}
        self.expect(len(history) >= 1 and len(detail.get('results', [])) == n and all(r['explanation'] and r['options'] for r in detail.get('results', [])),
                   '13 Historique et correction detaillee (explications, options)')
        profile = client.get('/api/quizzes/profile/', {'course_key': quiz['course_key']}).data
        weak = [c['concept'] for c in profile.get('weak_concepts', [])]
        self.expect(profile.get('is_first_time') is False and bool(weak) and (profile.get('overall_level') == 'beginner' or not first_time),
                   '14 Profil mis a jour (niveau debutant, notions faibles)', f"niveau={profile.get('overall_level')}, faiblesses={weak}",
                   warn_only=not first_time)

        # ---- 15-16 QCM adaptatif
        quiz2_res = post('/api/quizzes/generate/', base)
        d2 = quiz2_res.data if quiz2_res.status_code == 201 else {}
        quiz2 = d2.get('quiz') or {}
        self.expect(d2.get('status') == 'succeeded' and d2.get('mode') == 'adaptive' and bool(d2.get('profile_used', {}).get('weak_concepts')),
                   '15 Deuxieme QCM : adaptatif, cible les faiblesses', f"statut={d2.get('status')}, mode={d2.get('mode')}")
        self.expect(quiz2.get('difficulty') == 'easy' or not first_time, '15b Difficulte adaptee au niveau (debutant -> easy)', f"difficulte={quiz2.get('difficulty')}", warn_only=True)
        covered = [q['concept'] for q in quiz2.get('questions', []) if q['concept'].strip().lower() in {w.lower() for w in weak}]
        self.expect(bool(covered), '16 Au moins une question porte sur une notion faible', f'{len(covered)}/{len(quiz2.get("questions", []))} questions', warn_only=True)
        if not quiz2:
            return
        activity2 = QuizActivity.objects.get(pk=quiz2['id'])
        if options['show']:
            self.show_quiz(activity2)

        # ---- 17-18 bonnes reponses : le profil progresse
        right = {str(q.id): str(q.choices.filter(is_correct=True).first().id) for q in activity2.questions.all() if q.question_type == 'single'}
        if len(right) == len(quiz2['questions']):
            sub2 = client.post(f"/api/quizzes/{quiz2['id']}/submit/", {'answers': right}, format='json')
            self.expect(sub2.status_code == 201 and sub2.data.get('score') == 100.0, '17 Correction (toutes justes -> 100 %)', f"score={sub2.data.get('score')}")
            after = client.get('/api/quizzes/profile/', {'course_key': quiz['course_key']}).data
            gain = (after.get('overall_mastery') or 0) > (profile.get('overall_mastery') or 0)
            self.expect(gain, '18 La maitrise globale progresse apres de bonnes reponses', f"{profile.get('overall_mastery')} -> {after.get('overall_mastery')} (niveau {after.get('overall_level')})")

        # ---- 19-20 confidentialite et erreurs
        private = [other_client.get(f"/api/quizzes/{quiz['id']}/").status_code,
                   other_client.get(f"/api/quizzes/attempts/{sd.get('attempt_id')}/").status_code,
                   other_client.post(f"/api/quizzes/{quiz['id']}/submit/", {'answers': {}}, format='json').status_code]
        self.expect(private == [404, 404, 404] and other_client.get('/api/quizzes/history/').data == [],
                   '19 Confidentialite : un autre etudiant ne voit rien', f'codes {private}')
        bad = client.post(f"/api/quizzes/{quiz['id']}/submit/", {'answers': {'999999': '1'}}, format='json').status_code
        anonymous = APIClient().post('/api/quizzes/generate/', {}, format='json').status_code
        self.expect(bad == 400 and anonymous in (401, 403), '20 Entrees invalides refusees, acces anonyme refuse', f'soumission invalide={bad}, anonyme={anonymous}')

    def show_quiz(self, activity):
        self.stdout.write(f'    --- QCM {activity.mode} (difficulte {activity.difficulty}) ---')
        for q in activity.questions.prefetch_related('choices', 'sources'):
            sources = ', '.join(f'{p.chapter or p.passage_ref} p.{p.page_start}' for p in q.sources.all())
            self.stdout.write(f'    Q{q.position} [{q.concept_label}] {q.text}')
            for c in q.choices.all():
                self.stdout.write(f"       {'*' if c.is_correct else ' '} {c.text}")
            self.stdout.write(f'       explication : {q.explanation}')
            self.stdout.write(f'       sources : {sources}')

    def cleanup(self):
        from apps.B_GENERATION.generation.models import GenerationRequest
        from apps.B_GENERATION.quizzes.models import QuizActivity
        requests = list(GenerationRequest.objects.filter(pk__in=self.created_requests))
        QuizActivity.objects.filter(generation_request__in=requests).delete()
        for r in requests:
            r.delete()
        for u in self.created_users:
            try:
                u.delete()
            except Exception:
                pass
