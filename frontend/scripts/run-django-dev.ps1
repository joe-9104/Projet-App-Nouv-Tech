# Runs the real Django backend (Backend/backend) on http://127.0.0.1:8000
# using uv + local SQLite (no Postgres required, zero changes to Backend/).
$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path "$PSScriptRoot\..\.."
$BackendDir = Join-Path $RepoRoot "Backend\backend"
$ScriptsDir = Resolve-Path $PSScriptRoot

$env:PYTHONPATH = "$BackendDir;$ScriptsDir"
$env:DJANGO_SETTINGS_MODULE = "local_sqlite_settings"

Push-Location $BackendDir
try {
  uv run --python 3.13 `
    --with "Django>=5.2,<5.3" `
    --with "djangorestframework>=3.16,<3.17" `
    --with "psycopg[binary]>=3.2" `
    --with "pgvector>=0.4" `
    --with "python-dotenv>=1.0" `
    --with "google-auth>=2.40,<3.0" `
    python manage.py migrate --noinput

  uv run --python 3.13 `
    --with "Django>=5.2,<5.3" `
    --with "djangorestframework>=3.16,<3.17" `
    --with "psycopg[binary]>=3.2" `
    --with "pgvector>=0.4" `
    --with "python-dotenv>=1.0" `
    --with "google-auth>=2.40,<3.0" `
    python manage.py ensure_admin

  uv run --python 3.13 `
    --with "Django>=5.2,<5.3" `
    --with "djangorestframework>=3.16,<3.17" `
    --with "psycopg[binary]>=3.2" `
    --with "pgvector>=0.4" `
    --with "python-dotenv>=1.0" `
    --with "google-auth>=2.40,<3.0" `
    python manage.py runserver 127.0.0.1:8000 --noreload
} finally {
  Pop-Location
}
