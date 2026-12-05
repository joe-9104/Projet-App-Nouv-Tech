from django.contrib import admin

from .models import (
    ContextPassage,
    GeneratedContent,
    GenerationContext,
    GenerationRequest,
    GenerationRun,
    ValidationReport,
)

for model in (
    GenerationRequest,
    GenerationContext,
    ContextPassage,
    GenerationRun,
    ValidationReport,
    GeneratedContent,
):
    admin.site.register(model)
