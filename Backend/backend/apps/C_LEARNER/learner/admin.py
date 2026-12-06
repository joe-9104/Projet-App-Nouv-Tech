"""Administration Django du catalogue des concepts (C1 - LEARN-01)."""
from django.contrib import admin, messages

from .models import Concept, ConceptProposal, LearningObservation, QuestionConcept
from .services.concepts import approve_proposal_create_concept, approve_proposal_with_existing_concept, reject_proposal


@admin.register(Concept)
class ConceptAdmin(admin.ModelAdmin):
    list_display = ('code', 'nom', 'created_at', 'updated_at')
    search_fields = ('code', 'nom', 'description')
    ordering = ('code',)


@admin.register(QuestionConcept)
class QuestionConceptAdmin(admin.ModelAdmin):
    list_display = ('question', 'concept', 'mapping_confidence', 'source', 'created_at')
    list_filter = ('mapping_confidence', 'source')
    search_fields = ('question__text', 'concept__code', 'concept__nom')


@admin.register(ConceptProposal)
class ConceptProposalAdmin(admin.ModelAdmin):
    list_display = (
        'candidate_label',
        'normalized_code',
        'reason_type',
        'status',
        'resolved_concept',
        'question',
        'created_at',
        'updated_at',
    )
    list_filter = ('status', 'reason_type')
    search_fields = ('candidate_label', 'normalized_code', 'question__text')
    actions = ('action_approve_with_resolved_concept', 'action_create_concept_for_unknown', 'action_reject_proposals')

    @admin.action(description='Approuver et associer au concept sélectionné (resolved_concept)')
    def action_approve_with_resolved_concept(self, request, queryset):
        approved = 0
        for proposal in queryset:
            if proposal.resolved_concept is None:
                continue
            approve_proposal_with_existing_concept(proposal, proposal.resolved_concept)
            approved += 1
        self.message_user(
            request,
            f'{approved} proposition(s) approuvée(s) et associée(s).',
            level=messages.SUCCESS if approved else messages.WARNING,
        )

    @admin.action(description='Créer un nouveau Concept et approuver (propositions inconnues uniquement)')
    def action_create_concept_for_unknown(self, request, queryset):
        created = 0
        skipped = 0
        for proposal in queryset:
            if proposal.reason_type == ConceptProposal.ReasonType.AMBIGUOUS:
                skipped += 1
                continue
            approve_proposal_create_concept(proposal)
            created += 1
        self.message_user(
            request,
            f'{created} concept(s) créé(s) et associé(s). {skipped} proposition(s) ambiguë(s) ignorée(s).',
            level=messages.SUCCESS if created else messages.WARNING,
        )

    @admin.action(description='Rejeter les propositions sélectionnées')
    def action_reject_proposals(self, request, queryset):
        count = 0
        for proposal in queryset:
            reject_proposal(proposal)
            count += 1
        self.message_user(request, f'{count} proposition(s) rejetée(s).', level=messages.INFO)


@admin.register(LearningObservation)
class LearningObservationAdmin(admin.ModelAdmin):
    list_display = (
        'student',
        'concept',
        'question',
        'is_correct',
        'is_valid',
        'mapping_confidence',
        'attempt_id',
        'completed_at',
    )
    list_filter = ('is_correct', 'is_valid', 'mapping_confidence')
    search_fields = ('student__username', 'concept__code', 'concept__nom', 'document_id')
    ordering = ('-completed_at', '-id')

