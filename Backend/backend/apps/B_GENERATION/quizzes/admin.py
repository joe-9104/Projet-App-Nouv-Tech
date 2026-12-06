from django.contrib import admin

from .models import (
    AnswerResult,
    AttemptAnswer,
    Choice,
    Question,
    QuizActivity,
    QuizAttempt,
)

for model in (QuizActivity, Question, Choice, QuizAttempt, AttemptAnswer, AnswerResult):
    admin.site.register(model)
