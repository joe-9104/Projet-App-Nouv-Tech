"""Encodeur d'embeddings LEGER pour tester l'integration sans torch ni modele a telecharger.

Il hache les mots dans un vecteur de 384 dimensions (similarite lexicale, pas semantique) :
suffisant pour verifier le parcours B <-> A, mais PAS pour la qualite de recherche reelle.
En production, System A utilise son vrai modele (sentence-transformers).
"""
import re
import unicodedata
import zlib

from django.conf import settings

STOPWORDS = {
    'le', 'la', 'les', 'un', 'une', 'des', 'de', 'du', 'et', 'ou', 'en', 'au', 'aux', 'a', 'dans', 'par', 'pour',
    'sur', 'avec', 'sans', 'que', 'qui', 'est', 'sont', 'il', 'elle', 'ce', 'cette', 'ces', 'se', 'sa', 'son', 'ses',
    'ne', 'pas', 'plus', 'on', 'ou', 'd', 'l', 's', 'n', 'c', 'qu',
}


def tokens(text):
    text = unicodedata.normalize('NFKD', text.lower())
    text = ''.join(c for c in text if not unicodedata.combining(c))
    words = re.findall(r'[a-z0-9]+', text)
    # pluriels simples (graphes -> graphe) pour que la question et le cours se rejoignent
    return [w[:-1] if len(w) > 3 and w.endswith('s') else w for w in words if w not in STOPWORDS]


class HashingEncoder:
    def __init__(self, dimensions=None):
        self.dimensions = dimensions or getattr(settings, 'RAG_EMBEDDING_DIMENSIONS', 384)

    def encode(self, texts):
        vectors = []
        for text in texts:
            vec = [0.0] * self.dimensions
            for word in tokens(text):
                vec[zlib.crc32(word.encode()) % self.dimensions] += 1.0
            norm = sum(x * x for x in vec) ** 0.5 or 1.0
            vectors.append([x / norm for x in vec])
        return vectors
