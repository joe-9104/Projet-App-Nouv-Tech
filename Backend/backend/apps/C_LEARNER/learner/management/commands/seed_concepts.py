"""Commande idempotente pour initialiser le catalogue de concepts pédagogiques (LEARN-01)."""
import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from apps.C_LEARNER.learner.models import Concept
from apps.C_LEARNER.learner.services.concepts import normalize_concept_code

# Concepts issus de SAMPLE_COURSE (apps/B_GENERATION/generation/services/retrievers.py)
SAMPLE_COURSE_CONCEPTS = [
    {
        'code': 'definitions-des-graphes',
        'nom': 'Définitions des graphes',
        'description': 'Sommets, arêtes, arcs, degré, chemin, cycle et connexité d\'un graphe.',
        'aliases': ['Chapitre 1 - Definitions', 'Graphes', 'Definitions des graphes'],
    },
    {
        'code': 'representations-des-graphes',
        'nom': 'Représentations des graphes',
        'description': 'Matrice d\'adjacence O(n^2) et listes d\'adjacence O(n + m).',
        'aliases': ['Chapitre 2 - Representations', 'Matrice d\'adjacence', 'Listes d\'adjacence'],
    },
    {
        'code': 'parcours-en-largeur',
        'nom': 'Parcours en largeur',
        'description': 'Exploration niveau par niveau avec une file (BFS), plus courts chemins non pondérés.',
        'aliases': ['Chapitre 3 - Parcours en largeur', 'BFS', 'Breadth-First Search'],
    },
    {
        'code': 'parcours-en-profondeur',
        'nom': 'Parcours en profondeur',
        'description': 'Exploration récursive ou avec pile (DFS), cycles, composantes connexes et tri topologique.',
        'aliases': ['Chapitre 4 - Parcours en profondeur', 'DFS', 'Depth-First Search'],
    },
    {
        'code': 'algorithme-de-dijkstra',
        'nom': 'Algorithme de Dijkstra',
        'description': 'Plus courts chemins à poids positifs ou nuls avec file de priorité.',
        'aliases': ['Chapitre 5 - Plus courts chemins', 'Dijkstra', 'Plus courts chemins'],
    },
]


class Command(BaseCommand):
    help = 'Initialise ou met à jour le catalogue de concepts (idempotent).'

    def add_arguments(self, parser):
        parser.add_argument(
            '--file',
            type=str,
            help='Chemin vers un fichier JSON contenant une liste de concepts {code, nom, description?, aliases?}.',
        )

    def handle(self, *args, **options):
        entries = list(SAMPLE_COURSE_CONCEPTS)
        if options.get('file'):
            path = Path(options['file'])
            if not path.is_file():
                raise CommandError(f'Fichier JSON introuvable : {path}')
            try:
                loaded = json.loads(path.read_text(encoding='utf-8'))
            except json.JSONDecodeError as exc:
                raise CommandError(f'JSON invalide dans {path} : {exc}') from exc
            if not isinstance(loaded, list):
                raise CommandError('Le fichier JSON doit contenir une liste d\'objets concept.')
            entries = loaded

        created_count = 0
        updated_count = 0
        for item in entries:
            if not isinstance(item, dict) or not item.get('nom'):
                raise CommandError(f'Entrée concept invalide : {item!r}')
            code = normalize_concept_code(item.get('code') or item['nom'])
            if not code:
                raise CommandError(f'Code concept invalide pour : {item!r}')
            _, created = Concept.objects.update_or_create(
                code=code,
                defaults={
                    'nom': str(item['nom']).strip(),
                    'description': str(item.get('description') or '').strip(),
                    'aliases': list(item.get('aliases') or []),
                },
            )
            if created:
                created_count += 1
            else:
                updated_count += 1

        self.stdout.write(
            self.style.SUCCESS(
                f'Catalogue synchronisé : {created_count} créé(s), {updated_count} mis à jour.'
            )
        )
