"""
URL configuration for backend_django_server project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('apps.authentication.urls')),
    path('api/documents/', include('apps.A_RAG.documents.urls')),
    path('api/generation/', include('apps.B_GENERATION.generation.urls')),
    path('api/quizzes/', include('apps.B_GENERATION.quizzes.urls')),
    path('api/learning/', include('apps.C_LEARNER.learner.urls')),
    path('api/generation/', include('apps.B_GENERATION.generation.urls')),
path('api/quizzes/', include('apps.B_GENERATION.quizzes.urls')),
]
