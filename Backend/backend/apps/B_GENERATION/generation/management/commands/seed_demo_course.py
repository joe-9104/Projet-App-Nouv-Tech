"""Cree un cours de demonstration reel dans System A (Document + ExtractedDocument + chunks indexes).

Utilise le VRAI code de decoupage et d'indexation du System A, avec l'encodeur leger de dev_encoder.py
(pas de torch, pas de modele a telecharger). Idempotent : relancer la commande reindexe le meme document.

    python manage.py seed_demo_course --username monnom
"""
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

from apps.B_GENERATION.generation.services.dev_encoder import HashingEncoder
from apps.B_GENERATION.generation.services.retrievers import SAMPLE_COURSE

DEMO_NAME = 'Cours de demonstration - Graphes.pdf'


class Command(BaseCommand):
    help = 'Cree un cours de demonstration indexe (sans torch) pour tester System B avec System A.'

    def add_arguments(self, parser):
        parser.add_argument('--username', help="Compte proprietaire du cours (defaut : 1er superutilisateur)")

    def handle(self, *args, **options):
        try:
            from apps.A_RAG.documents.models import Document, ExtractedDocument
            from apps.A_RAG.documents.rag_indexing import DocumentIndexingService
        except Exception as exc:
            raise CommandError(f'System A (RAG) absent ou ancien : fusionnez main d\'abord ({exc})')

        User = get_user_model()
        users = User.objects.all()
        if options['username']:
            user = users.filter(**{User.USERNAME_FIELD: options['username']}).first()
        else:
            user = users.filter(is_superuser=True).order_by('pk').first() or users.order_by('pk').first()
        if not user:
            raise CommandError('Aucun utilisateur : creez-en un avec `python manage.py createsuperuser`.')

        pages = [
            {'page_index': i, 'blocks': [
                {'type': 'title', 'content': title},
                {'type': 'paragraph', 'content': text, 'block_id': f'blk_{i}_1'},
            ]}
            for i, (title, text) in enumerate(SAMPLE_COURSE)
        ]
        document = Document.objects.filter(owner=user, original_filename=DEMO_NAME).first()
        if document is None:
            document = Document.objects.create(
                owner=user, original_filename=DEMO_NAME, file_data=b'%PDF-demo', status=Document.Status.READY,
            )
        extracted, _ = ExtractedDocument.objects.update_or_create(
            document=document,
            defaults={'extraction_metadata': {'engine': 'demo'}, 'normalized_content': {'pages': pages}},
        )
        _, count = DocumentIndexingService(encoder=HashingEncoder()).index_document(extracted)

        self.stdout.write(self.style.SUCCESS(f'Cours de demonstration pret pour {user} : {count} passages indexes.'))
        self.stdout.write(f'  id du document : {document.id}')
        self.stdout.write('  scope a utiliser : {"document_ids": ["%s"]}' % document.id)
        self.stdout.write('  .env.b : GENERATION_RETRIEVER=apps.B_GENERATION.generation.services.a_rag_retriever.ARagLightRetriever')
