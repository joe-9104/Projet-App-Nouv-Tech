"""Retrievers utilisables par B.

FakeRetriever sert au developpement et aux tests tant que RAG-03 (System A)
n'est pas termine. Pour brancher le vrai service, definir dans settings.py :

    GENERATION_RETRIEVER = "chemin.vers.MonRetriever"

Un retriever expose : search(owner, query, scope, top_k) -> RetrievalResult
"""
from django.utils.module_loading import import_string

from ..contracts import RetrievalResult, RetrievedPassage

DEFAULT_RETRIEVER = 'apps.B_GENERATION.generation.services.retrievers.FakeRetriever'


SAMPLE_COURSE = [
    ('Chapitre 1 - Definitions', 'Un graphe G = (S, A) est forme d\'un ensemble S de sommets et d\'un ensemble A d\'aretes '
     'qui relient des paires de sommets. Il est non oriente si les aretes n\'ont pas de sens, oriente sinon (on parle alors d\'arcs). '
     'Le degre d\'un sommet est le nombre d\'aretes qui lui sont incidentes. Un chemin est une suite de sommets consecutifs reliee par des aretes, '
     'un cycle est un chemin qui revient a son point de depart, et un graphe est connexe quand deux sommets quelconques sont relies par un chemin.'),
    ('Chapitre 2 - Representations', 'Un graphe de n sommets et m aretes se represente de deux facons. La matrice d\'adjacence est un tableau n x n '
     'ou la case (i, j) vaut 1 si i et j sont relies : elle occupe O(n^2) memoire et teste l\'existence d\'une arete en O(1). '
     'Les listes d\'adjacence associent a chaque sommet la liste de ses voisins : elles occupent O(n + m) memoire et sont mieux adaptees '
     'aux graphes peu denses, qui sont les plus frequents en pratique.'),
    ('Chapitre 3 - Parcours en largeur', 'Le parcours en largeur (BFS) explore le graphe niveau par niveau a partir d\'un sommet source, '
     'en utilisant une file : on visite d\'abord tous les voisins de la source, puis les voisins de ces voisins. '
     'Dans un graphe non pondere, il donne les plus courts chemins en nombre d\'aretes depuis la source. '
     'Sa complexite est O(n + m) avec des listes d\'adjacence.'),
    ('Chapitre 4 - Parcours en profondeur', 'Le parcours en profondeur (DFS) suit un chemin le plus loin possible avant de revenir en arriere, '
     'en utilisant une pile ou la recursivite. Il sert a detecter les cycles, a calculer les composantes connexes et a effectuer un tri topologique '
     'd\'un graphe oriente sans cycle. Sa complexite est aussi O(n + m) avec des listes d\'adjacence.'),
    ('Chapitre 5 - Plus courts chemins', 'L\'algorithme de Dijkstra calcule les plus courts chemins depuis un sommet source dans un graphe dont '
     'les poids sont positifs ou nuls. Il maintient pour chaque sommet une distance provisoire et choisit a chaque etape le sommet non traite '
     'de distance minimale, grace a une file de priorite. Sa complexite est O((n + m) log n). Il ne fonctionne pas correctement si le graphe '
     'contient des aretes de poids negatif.'),
]


class FakeRetriever:
    """Renvoie un mini-cours de test sur les graphes, sans toucher au System A.

    La requete est ignoree : une question sans rapport avec les graphes doit donc
    amener le LLM a repondre "contexte insuffisant", ce qui permet de tester ce cas.
    """

    def search(self, owner, query, scope, top_k=5):
        passages = [
            RetrievedPassage(
                passage_ref=f'fake-passage-{i}',
                text=text,
                page_start=i,
                page_end=i,
                chapter=chapter,
                score=round(1.0 - i * 0.05, 2),
            )
            for i, (chapter, text) in enumerate(SAMPLE_COURSE[:top_k], start=1)
        ]
        return RetrievalResult(status='ok', passages=passages)


def get_retriever():
    """Retriever choisi par settings.py ou par la variable GENERATION_RETRIEVER (ex. dans .env.b)."""
    from .llm_client import _config  # importer llm_client charge aussi apps/B_GENERATION/.env.b
    return import_string(_config('GENERATION_RETRIEVER', DEFAULT_RETRIEVER))()
