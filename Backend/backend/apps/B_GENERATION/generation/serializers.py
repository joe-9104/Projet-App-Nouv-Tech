from rest_framework import serializers

from .models import GenerationRequest


class OptionalJSONField(serializers.JSONField):
    """JSON facultatif : un champ laisse vide dans le formulaire vaut {}."""

    def to_internal_value(self, data):
        if data is None or (isinstance(data, str) and not data.strip()):
            return {}
        return super().to_internal_value(data)


class GenerationRequestCreateSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=[('summary', 'summary'), ('explanation', 'explanation')])
    query = serializers.CharField(max_length=2000, style={'base_template': 'textarea.html', 'rows': 3})
    scope = OptionalJSONField(required=False, default=dict, initial=dict)


def serialize_request(gen_request: GenerationRequest) -> dict:
    """Representation de sortie d'une demande (statut, contexte, contenu et sources)."""
    context = getattr(gen_request, 'context', None)
    content = gen_request.contents.order_by('-created_at').first()
    data = {
        'id': str(gen_request.id),
        'kind': gen_request.kind,
        'query': gen_request.query,
        'status': gen_request.status,
        'retrieval_status': context.retrieval_status if context else None,
        'attempts': gen_request.runs.count(),
        'content': None,
    }
    if content:
        data['content'] = {
            'title': content.title,
            'body': content.body,
            'sources': [
                {
                    'tag': f'S{p.rank}',
                    'passage_ref': p.passage_ref,
                    'document_id': str(p.document_id) if p.document_id else None,
                    'page_start': p.page_start,
                    'page_end': p.page_end,
                    'chapter': p.chapter,
                }
                for p in content.sources.order_by('rank')
            ],
        }
    return data
