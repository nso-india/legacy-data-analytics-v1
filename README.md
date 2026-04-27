# MOSPI Legacy Data AI Platform

[![Python 3.11+](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/downloads/)
[![Django 5.1](https://img.shields.io/badge/Django-5.1-092E20.svg)](https://www.djangoproject.com/)
[![SvelteKit 2](https://img.shields.io/badge/SvelteKit-2.x-FF3E00.svg)](https://kit.svelte.dev/)
[![Qdrant](https://img.shields.io/badge/Qdrant-vector%20store-DC382D.svg)](https://qdrant.tech/)
[![Docker](https://img.shields.io/badge/docker-compose-2496ED.svg)](https://docs.docker.com/compose/)

A document processing and conversational analytics platform for India's Ministry of Statistics and Programme Implementation (MoSPI). Ingests legacy statistical documents (PDF, DOCX, XLSX, scanned images), extracts tables and text via [Docling](https://github.com/docling-project/docling), indexes content into [Qdrant](https://qdrant.tech), and exposes the corpus through a Retrieval-Augmented Generation (RAG) chat and a natural-language-to-SQL interface powered by [Vanna](https://vanna.ai).

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Quick Start](#quick-start)
  - [Prerequisites](#prerequisites)
  - [Clone the Repository](#clone-the-repository)
  - [Environment Configuration](#environment-configuration)
  - [Generate JWT Keys](#generate-jwt-keys)
  - [Start the Stack](#start-the-stack)
  - [Pull LLM Models](#pull-llm-models)
  - [Access the Application](#access-the-application)
- [Services](#services)
- [API Reference](#api-reference)
- [Configuration](#configuration)
- [Data Flow](#data-flow)
- [Deployment](#deployment)
- [Logs and Monitoring](#logs-and-monitoring)
- [Security](#security)
- [Project Structure](#project-structure)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)
- [Acknowledgments](#acknowledgments)

---

## Overview

The MOSPI platform turns scanned and digital statistical publications into a queryable knowledge base. Users upload documents, review the structured extraction, and then chat with the corpus or ask analytical questions in natural language. Two complementary querying modes are supported:

1. **RAG Chat** — semantic retrieval over document chunks for descriptive questions.
2. **Natural-Language-to-SQL** — Vanna-driven SQL generation over extracted tables, returning a dataframe and an auto-generated Plotly chart.

Documents progress through a clear lifecycle: `PENDING → IN_PROGRESS → UNDER_REVIEW → POST_REVIEW_PROCESSING → COMPLETED` (or `FAILED`). Reviewers can edit extracted tables and add comments before the data is committed to the SQL knowledge base.

**Key capabilities:**

- Asynchronous document processing pipeline (Docling → chunking → embeddings → Qdrant)
- Real-time streaming chat over WebSockets with multi-language responses (configurable via the `Language` model)
- Two chat modes: **General** (whole corpus) and **Table-Specific** (selected tables only)
- Natural-language-to-SQL with auto-routed query generation and Plotly visualisation
- AI-generated review comments on extracted documents
- Full user management: signup, email verification, password reset, role-based admin, bulk import
- Production-grade security: JWT RS256, account lockout, concurrent-session prevention, per-user storage quotas, rate limiting

---

## Architecture

```
                            ┌────────────────┐
                            │  SvelteKit UI  │
                            │  (port 3000)   │
                            └───────┬────────┘
                                    │ HTTPS / WSS
                                    ▼
        ┌───────────────────────────────────────────────────┐
        │       Django + Daphne (ASGI)  ─ port 8000         │
        │  REST API · WebSockets · JWT (RS256) · Channels   │
        └───┬──────────┬─────────┬──────────┬──────────┬────┘
            │          │         │          │          │
            ▼          ▼         ▼          ▼          ▼
        ┌──────┐  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐
        │ Pg   │  │ Pg     │ │ Qdrant │ │ Redis  │ │ Celery │
        │ app  │  │ tables │ │ vectors│ │ broker │ │ worker │
        └──────┘  └────────┘ └────────┘ └────────┘ └───┬────┘
                                                       │
                                       ┌───────────────┴────────────────┐
                                       ▼                                ▼
                                ┌──────────────┐                 ┌────────────┐
                                │ Docling-Serve│                 │   Ollama   │
                                │  extraction  │                 │ local LLMs │
                                └──────────────┘                 └────────────┘
```

The Django service exposes both the REST API (DRF) and WebSocket consumers (Channels). Long-running work — Docling extraction, chunking, embedding, Vanna training — is dispatched to Celery and persisted to PostgreSQL and Qdrant. The frontend is a stand-alone SvelteKit app that talks to the backend over HTTP and WebSockets.

---

## Features

### Document Ingestion & Review
- Multi-file upload with rate limiting (20/hr authenticated, 5/hr anonymous)
- Docling-powered extraction of layout, text, and tables from PDF, DOCX, XLSX, PNG, JPG
- HybridChunker chunking with configurable token overlap
- Reviewer workflow with edit / remove / table-merge comments and a full `ChangeLog` audit trail
- AI-generated comments on document content for reviewer assistance

### Conversational Analytics
- Streaming WebSocket chat (`ChatConsumer`) with per-message language selection
- **General mode** — semantic search over the entire indexed corpus
- **Table-Specific mode** — restrict retrieval to a curated set of tables (max configurable)
- Voice input via Whisper-based speech-to-text
- Multi-language responses driven by the `Language` model (codes such as `en`, `hi`, `kn`)

### Natural-Language to SQL (Vanna)
- `POST /api/query-enhanced/` orchestrates: Qdrant chunk search → semantic table selection → Vanna SQL generation → execution → Plotly chart
- Strict prompt engineering for table names of the form `table_<number>_<id>_<hash>` and exact column-name preservation
- Pluggable SQL LLM backend: Anthropic Claude (default) or Ollama

### User Management
- Email-based signup with 24-hour verification token
- Password reset via the MOSPI SMTP relay
- JWT RS256 access (7-day) and refresh (30-day) tokens
- Account lockout after 5 failed login attempts (30-minute cooldown)
- Single concurrent session per user, enforced via middleware
- Per-user storage quotas (file count and total MB)
- Admin endpoints for CRUD, activation/deactivation, and bulk CSV import

---

## Tech Stack

### Backend

| Layer | Technology |
|-------|------------|
| Framework | Django 5.1, Django REST Framework |
| ASGI server | Daphne, Channels, channels-redis |
| Async tasks | Celery 5.3+ (Redis broker) |
| Auth | djangorestframework-simplejwt (RS256), jwcrypto |
| Vector store | Qdrant + qdrant-client[fastembed] |
| RAG/SQL | Vanna 0.7.9, LiteLLM, Anthropic SDK, Ollama |
| Document parsing | Docling 2.69, docling-core, RapidOCR |
| Database | PostgreSQL 14 (×2 — app DB + extracted-tables DB) |
| Cache / queue | Redis 7 |
| Static files | Whitenoise |
| Health checks | django-health-check |

### Frontend

| Layer | Technology |
|-------|------------|
| Framework | SvelteKit 2.16, Svelte 5 |
| Bundler | Vite 6 |
| Styling | TailwindCSS 3.4, tailwind-merge, bits-ui |
| Icons | lucide-svelte |
| Markdown | marked, highlight.js, prismjs, dompurify |
| Charts | plotly.js-dist-min |
| Notifications | svelte-sonner |

### Infrastructure

| Service | Image |
|---------|-------|
| App database | postgres:14 |
| Tables database | postgres:14 |
| Vector store | qdrant/qdrant |
| LLM runtime | ollama/ollama |
| Document parser | quay.io/docling-project/docling-serve |
| Broker / cache | redis:7 |

GPU is supported (and recommended) for `qdrant`, `ollama`, `docling-serve`, `web`, and `celery` via NVIDIA CDI in `docker-compose.yml`.

---

## Quick Start

### Prerequisites

- Docker and Docker Compose v2
- (Recommended) NVIDIA GPU with the [NVIDIA Container Toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/) installed
- `openssl` for generating JWT signing keys
- ~30 GB free disk for the Ollama model cache, embeddings cache, and Postgres volumes

### Clone the Repository

```bash
git clone https://github.com/EduBild-Git/Mospi-Ps2.git
cd Mospi-Ps2
```

### Environment Configuration

Create a `.env` file in the project root. The values below are a working starting point — replace anything wrapped in `<…>` for a non-development deployment.

```env
# ── Core ─────────────────────────────────────────────────────────
DEBUG=0
SECRET_KEY=<generate-a-50-char-random-string>
DJANGO_SETTINGS_MODULE=config.settings
ALLOWED_HOSTS=localhost,127.0.0.1
FRONTEND_URL=http://localhost:3000

# ── App Database (Postgres) ──────────────────────────────────────
POSTGRES_DB=postgres
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
DB_HOST=db
DB_PORT=5432

# ── Extracted-Tables Database (separate Postgres) ────────────────
FILE_TABLE_POSTGRES_DB=postgres
FILE_TABLE_POSTGRES_USER=postgres
FILE_TABLE_POSTGRES_PASSWORD=postgres
FILE_TABLE_DB_HOST=file_data_db
FILE_TABLE_DB_PORT=5432

# ── Docling (extraction service) ─────────────────────────────────
DOCLING_URL=http://docling-serve:5001

# ── Qdrant (vector store) ────────────────────────────────────────
QDRANT_HOST=http://qdrant
QDRANT_PORT=6333
QDRANT_API_KEY=<change-me>
QDRANT_URL=http://qdrant:6333
QDRANT_COLLECTION_NAME=files
QDRANT_TABLE_COLLECTION_NAME=table_catalog
QDRANT_SUMMARY_COLLECTION_NAME=table_summaries
QDRANT_QUERY_LIMIT=10
QDRANT_TABLE_QUERY_LIMIT=12
QDRANT_EMBEDDING_MODEL=BAAI/bge-small-en
QDRANT_GPU_ENABLED=0
CHUNK_OVERLAP_TOKENS=128

# ── Per-user quotas ──────────────────────────────────────────────
MAX_FILES_PER_USER=100
MAX_STORAGE_PER_USER_MB=500
MAX_SELECTED_TABLES=10

# ── General-purpose / chat LLM ───────────────────────────────────
LLM_TYPE=ollama
LLM_API_KEY=ollama
LLM_API_URL=http://ollama:11434
LLM_NAME=ollama/gpt-oss:120b
LLM_LITELLM_MODEL_NAME=ollama/gpt-oss:120b
LLM_VANNA_MODEL_NAME=gpt-oss:120b
LLM_PROMPT_FOLDER=./prompts
LLM_MAX_RETRIES=5

# ── AI Comments LLM (reviewer assistance) ────────────────────────
AI_COMMENTS_LLM_TYPE=ollama
AI_COMMENTS_LLM_API_KEY=ollama
AI_COMMENTS_LLM_API_URL=http://ollama:11434
AI_COMMENTS_LLM_MODEL_NAME=ollama/gpt-oss:120b

# ── SQL Query LLM (Vanna) ────────────────────────────────────────
# Default uses local Ollama; switch to Claude by uncommenting the
# Anthropic block below.
SQL_QUERY_LLM_TYPE=ollama
SQL_QUERY_LLM_MODEL_NAME=gpt-oss:120b
# SQL_QUERY_LLM_TYPE=claude
# SQL_QUERY_LLM_MODEL_NAME=claude-sonnet-4-5-20250929
# ANTHROPIC_API_KEY=<api-key>

# ── Celery / Redis ───────────────────────────────────────────────
CELERY_BROKER_URL=redis://redis:6379/0
CELERY_RESULT_BACKEND=django-db
CELERY_WORKER_CONCURRENCY=4

# ── Email (MOSPI SMTP API) ───────────────────────────────────────
MOSPI_SMTP_API_URL=<smtp-api-url>
MOSPI_SMTP_AUTH_KEY=<auth-key>
DEFAULT_FROM_EMAIL=noreply.nso.india@mospi.gov.in
```

See [Configuration](#configuration) for the full list of supported variables.

### Generate JWT Keys

JWT tokens are signed with **RS256** (asymmetric). Generate an RSA key pair before the first run:

```bash
mkdir -p keys
openssl genrsa -out keys/jwt-private.pem 4096
openssl rsa  -in keys/jwt-private.pem -pubout -out keys/jwt-public.pem
chmod 600 keys/jwt-private.pem
```

### Start the Stack

```bash
docker compose up -d --build
docker compose ps
```

The first build pulls the Docling model weights and may take several minutes.

### Pull LLM Models

The Ollama container starts empty. Pull the models referenced in your `.env`:

```bash
# Default model used by chat / AI comments / Vanna in the example .env
docker exec -it ollama ollama pull gpt-oss:120b

# Or any other model you have configured
# docker exec -it ollama ollama pull qwen2.5-coder:32b
```

### Access the Application

| Surface | URL |
|---------|-----|
| Frontend (SvelteKit) | http://localhost:3000 |
| Backend API | http://localhost:8000 |
| Django Admin | http://localhost:8000/admin |
| Health check | http://localhost:8000/health/ |
| Qdrant dashboard | http://localhost:6333/dashboard |
| Docling UI | http://localhost:5001 |
| Ollama API | http://localhost:7869 |

---

## Services

Defined in [docker-compose.yml](docker-compose.yml):

| Service | Host port → Container port | Purpose |
|---------|---------------------------|---------|
| `web` | `8000 → 8002` (+ `5678` debug) | Django + Daphne ASGI server. Runs migrations, serves REST + WebSocket. |
| `frontend` | `3000 → 3000` | SvelteKit application. |
| `db` | `5432 → 5432` | Primary Postgres (users, chats, files, comments, changelogs). |
| `file_data_db` | `5434 → 5432` | Secondary Postgres for extracted tables (queried by Vanna). |
| `qdrant` | `6333 → 6333`, `6334 → 6334` | Vector store for document chunks, table catalog, and table summaries. |
| `redis` | `6379 → 6379` | Celery broker + Channels layer + cache. |
| `celery` | `5679 → 5678` (debug) | Celery worker. Runs the Docling/Qdrant/Vanna pipelines. |
| `ollama` | `7869 → 11434` | Local LLM inference. Configurable model. |
| `docling-serve` | `5001 → 5001` | Docling extraction microservice with built-in UI. |

GPU access is reserved for `web`, `celery`, `qdrant`, `ollama`, and `docling-serve` via NVIDIA CDI; comment those blocks out if you are deploying CPU-only.

---

## API Reference

A non-exhaustive overview of the most useful endpoints. See the relevant `urls.py` for the full routing table.

### Authentication & Users — `user_management/`

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/signup/` | Create a new user; sends a verification email. |
| POST | `/api/verify-email/` | Verify an email using the token from the signup mail. |
| POST | `/api/password-reset/` | Initiate a password reset. |
| POST | `/api/password-reset/confirm/` | Complete a password reset. |
| POST | `/api/token/` | Obtain a JWT access + refresh token pair. |
| POST | `/api/token/refresh/` | Refresh an access token. |
| GET  | `/api/profile/` | Authenticated user profile. |
| GET / POST | `/api/users/` | Admin: list or create users. |
| POST | `/api/users/bulk-create/` | Admin: bulk-create users from CSV. |

### File Upload & Review — `uploader/`

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/upload/` | Multi-file upload. Rate-limited. |
| GET  | `/api/files/<id>/raw/` | Download the original file. |
| GET  | `/api/files/<id>/processed/` | Docling JSON + extracted table mappings. |
| POST | `/api/files/<id>/approve-file/` | Mark a file reviewed; triggers Vanna training. |
| POST | `/api/files/<id>/ai-comments/` | Generate AI review comments. |
| GET / POST | `/api/table-mappings/` | List or create extracted-table metadata. |
| GET  | `/api/change-logs/` | Audit trail of file edits. |

### Chat — `chat/`

| Method | Path | Description |
|--------|------|-------------|
| GET / POST | `/api/chat/chats/` | List or create chat sessions. |
| GET  | `/api/chat/chats/<id>/` | Chat detail with messages and table snapshots. |
| GET  | `/api/chat/chats/<id>/messages/` | Messages for a chat. |
| GET  | `/api/chat/languages/` | Active response languages. |
| WS   | `/ws/chat/<chat_id>/` | Streaming chat. Send `set_language` control messages to switch language mid-session. |

### Natural-Language SQL — `vanna_adapter/`

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/query-enhanced/` | Natural-language → SQL → dataframe + Plotly chart. |
| POST | `/api/search-tables/` | Semantic search over the table catalog. |

---

## Configuration

Configuration is read from `.env` and consumed by [config/settings.py](config/settings.py). Variables marked **required** must be set in production (`DEBUG=0`).

### Core

| Variable | Default | Required | Notes |
|----------|---------|----------|-------|
| `DEBUG` | `1` | yes | Set `0` for production. Switches DB to Postgres and turns on security headers. |
| `SECRET_KEY` | hardcoded dev value | **yes** | Generate a fresh random string for production. |
| `ALLOWED_HOSTS` | `*` (dev) | **yes** | Comma-separated host list. |
| `FRONTEND_URL` | `https://legacydata.ai.mospi.gov.in` | yes | Used for verification and password-reset email links. |

### Databases

| Variable | Default | Notes |
|----------|---------|-------|
| `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD` | `postgres` | Primary application database. |
| `DB_HOST` / `DB_PORT` | `db` / `5432` | Hostname inside the Compose network. |
| `FILE_TABLE_*` | mirrors above | Separate database for extracted tables. |

### Qdrant

| Variable | Default | Notes |
|----------|---------|-------|
| `QDRANT_URL` | `http://qdrant:6333` | Full URL. |
| `QDRANT_API_KEY` | `abc123` | **Change in production.** |
| `QDRANT_COLLECTION_NAME` | `files` | Document chunk collection. |
| `QDRANT_TABLE_COLLECTION_NAME` | `table_catalog` | Table metadata collection. |
| `QDRANT_SUMMARY_COLLECTION_NAME` | `table_summaries` | Table summary collection. |
| `QDRANT_QUERY_LIMIT` | `10` | Max chunks returned per query. |
| `QDRANT_TABLE_QUERY_LIMIT` | `12` | Max tables returned per query. |
| `QDRANT_EMBEDDING_MODEL` | `BAAI/bge-small-en` | Use `BAAI/bge-large-en-v1.5` for higher quality. |
| `QDRANT_GPU_ENABLED` | `0` | Enable GPU-backed FastEmbed. |
| `CHUNK_OVERLAP_TOKENS` | `128` | Token overlap when chunking documents. |

### LLMs

Three independent LLM slots can be wired to any combination of Ollama, OpenAI, or Anthropic:

| Slot | Variables | Used For |
|------|-----------|----------|
| General / chat | `LLM_TYPE`, `LLM_API_KEY`, `LLM_API_URL`, `LLM_NAME`, `LLM_LITELLM_MODEL_NAME`, `LLM_VANNA_MODEL_NAME` | Chat responses. |
| AI comments | `AI_COMMENTS_LLM_TYPE`, `AI_COMMENTS_LLM_API_KEY`, `AI_COMMENTS_LLM_API_URL`, `AI_COMMENTS_LLM_MODEL_NAME` | Reviewer-assistant comments on documents. |
| SQL generation | `SQL_QUERY_LLM_TYPE`, `SQL_QUERY_LLM_MODEL_NAME`, `ANTHROPIC_API_KEY` (only when type=`claude`) | Vanna text-to-SQL. |

### Quotas & Rate Limits

| Variable | Default | Notes |
|----------|---------|-------|
| `MAX_FILES_PER_USER` | `100` | Hard cap per user. |
| `MAX_STORAGE_PER_USER_MB` | `500` | Per-user storage in MB. |
| `MAX_SELECTED_TABLES` | `10` | Max tables per table-specific chat. |

DRF throttles (defined in `config/settings.py`):

| Scope | Rate |
|-------|------|
| `user` | 25/minute |
| `anon` | 12/minute |
| `signup` | 3/hour per IP |
| `resend_verification` | 5/hour per IP |
| `upload_user` | 20/hour |
| `upload_anon` | 5/hour |

### Celery / Redis

| Variable | Default |
|----------|---------|
| `CELERY_BROKER_URL` | `redis://redis:6379/0` |
| `CELERY_RESULT_BACKEND` | `django-db` |
| `CELERY_WORKER_CONCURRENCY` | `4` |

### Email

The platform uses MoSPI's SMTP relay rather than direct SMTP. Configure:

| Variable | Notes |
|----------|-------|
| `MOSPI_SMTP_API_URL` | MoSPI mail-service endpoint. |
| `MOSPI_SMTP_AUTH_KEY` | Auth key for the relay. |
| `DEFAULT_FROM_EMAIL` | Sender address (default `noreply.nso.india@mospi.gov.in`). |

---

## Data Flow

### Upload pipeline

1. **Upload** — `POST /api/upload/` creates an `UploadedFile` row with `status=PENDING` and dispatches `process_uploaded_file` to Celery.
2. **Extract** — The worker calls `docling-serve` for layout, text, and table extraction.
3. **Chunk** — `HybridChunker` splits the document with `CHUNK_OVERLAP_TOKENS` overlap.
4. **Embed & index** — Chunks are embedded with FastEmbed (`QDRANT_EMBEDDING_MODEL`) and written to Qdrant under `QDRANT_COLLECTION_NAME`.
5. **Tables** — Each detected table becomes an `ExtractedTableMapping` and is captioned via the LLM. Status flips to `UNDER_REVIEW`.
6. **Review** — A reviewer edits cells, adds comments, and approves via `POST /api/files/<id>/approve-file/`.
7. **Train Vanna** — `process_reviewed_file` ingests the table DDL + sample rows into Vanna's knowledge base, indexes table metadata in `QDRANT_TABLE_COLLECTION_NAME`, and flips status to `COMPLETED`.

### Chat / query pipeline

- **General chat** — User message → Qdrant semantic search over `QDRANT_COLLECTION_NAME` → LLM completion → streamed back over WebSocket.
- **Table-specific chat** — Same as above, filtered to the chat's `selected_tables`.
- **NL-to-SQL** — `POST /api/query-enhanced/`:
  1. Search document chunks in Qdrant for context.
  2. Pick the most relevant tables from `QDRANT_TABLE_COLLECTION_NAME`.
  3. Vanna LLM generates SQL with strict column/table-name handling.
  4. SQL is executed against `file_data_db`.
  5. Response includes the SQL, the result dataframe, and a Plotly chart.

---

## Deployment

### Production checklist

- Generate a fresh `SECRET_KEY` and rotate `QDRANT_API_KEY`.
- Set `DEBUG=0` and populate `ALLOWED_HOSTS` and `FRONTEND_URL`.
- Front the stack with a reverse proxy (Nginx / Traefik) terminating TLS. The Django app is configured to honour `X-Forwarded-Proto` and emit HSTS when `DEBUG=0`.
- Run `web` and `celery` with persistent volumes for `media/`, `staticfiles/`, and the Qdrant cache.
- Back up both Postgres volumes and the Qdrant volume on a schedule.
- Lock down the Docling, Ollama, Qdrant, and Postgres ports — only `web` and `frontend` should be reachable from outside the host.
- Confirm GPU passthrough with `docker exec web nvidia-smi`.

### Deploy scripts

- [deploy.sh](deploy.sh) — entrypoint for the `web` container. Runs `collectstatic`, `migrate`, then starts Daphne (or Django's dev server when `DEBUG=1`).
- [deploy-celery.sh](deploy-celery.sh) — entrypoint for the `celery` container. Starts a Celery worker; in `DEBUG=1` mode it auto-reloads on `.py` changes.

---

## Logs and Monitoring

```bash
# Tail all services
docker compose logs -f

# Tail a specific service
docker compose logs -f web
docker compose logs -f celery
docker compose logs -f ollama
docker compose logs -f docling-serve

# Resource usage
docker stats

# Health check
curl http://localhost:8000/health/
```

The `health/` endpoint reports DB, cache, and storage status via `django-health-check`.

---

## Security

The platform implements several hardening measures by default:

- **JWT RS256** — asymmetric signing with keys in [keys/](keys/); no shared HMAC secret.
- **Email-as-identifier** — usernames are non-sequential, mitigating user enumeration.
- **Account lockout** — 5 failed logins → 30-minute cooldown.
- **Concurrent-session prevention** — `ConcurrentSessionMiddleware` invalidates older sessions on new login.
- **Token blacklist** — JWTs can be revoked on logout or role change.
- **Rate limiting** — DRF throttles on auth, signup, upload, and table endpoints.
- **Storage quotas** — per-user file count and total MB limits.
- **CSRF + secure cookies** — `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, `SameSite=Lax`.
- **HSTS + HTTPS redirect** — enabled automatically when `DEBUG=0`.
- **Custom security headers** — `SecurityHeadersMiddleware` adds Content-Security-Policy (with per-request nonce), Referrer-Policy, Permissions-Policy, X-Content-Type-Options, and X-XSS-Protection; clickjacking is blocked via Django's `XFrameOptionsMiddleware` (`X_FRAME_OPTIONS=DENY` when `DEBUG=0`).

---

## Project Structure

```
Mospi-Ps2/
├── config/                 # Django project (settings, ASGI, URLs, middleware)
├── chat/                   # Chat models, REST views, WebSocket consumer, Language model
├── uploader/               # File upload, Docling pipeline, review workflow, ChangeLog
├── user_management/        # AbstractUser, JWT RS256 auth, signup/verify/reset, admin
├── vanna_adapter/          # Vanna init, NL-to-SQL view, Vanna training Celery tasks
├── qdrant_adapter/         # Singleton Qdrant client + FastEmbed setup
├── prompts/                # JSON prompt templates (chat, table chat, AI comments, charts)
├── ragpipeline.py          # Open WebUI integration pipeline
├── frontend/               # SvelteKit app
│   └── src/routes/
│       ├── (app)/          # Authenticated routes (chat, dashboard, document edit/view)
│       │   ├── c/[id]/     # Live chat
│       │   ├── data-intelligence/
│       │   ├── document/edit/[id]/
│       │   ├── document/view/[id]/
│       │   └── dashboard/
│       ├── login/  signup/  verify-email/  forgot-password/  reset-password/
│       └── (app)/(admin)/  # Admin UI
├── keys/                   # JWT RSA key pair (untracked — add to .gitignore before committing)
├── media/                  # Uploaded files
├── staticfiles/            # Collected static assets
├── deploy.sh               # web container entrypoint
├── deploy-celery.sh        # celery container entrypoint
├── docker-compose.yml
├── Dockerfile
├── requirements.txt
└── requirements-dev.txt
```

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| `web` keeps restarting with `psycopg2.OperationalError` | Postgres not ready before migrations | Wait for `db` to become healthy, then `docker compose restart web`. |
| Uploads succeed but never finish processing | Celery worker not running or Docling unreachable | `docker compose logs -f celery` and confirm `DOCLING_URL` is reachable from the worker. |
| `query-enhanced` returns empty | No tables indexed yet, or `QDRANT_TABLE_COLLECTION_NAME` mismatch | Approve at least one file to trigger Vanna training. |
| `nvidia-smi` not found inside containers | NVIDIA Container Toolkit not installed on the host | Install per the NVIDIA docs or remove the `deploy.resources.reservations.devices` blocks. |
| Login returns 401 with valid credentials | `keys/jwt-private.pem` missing or wrong permissions | Regenerate the key pair (see [Generate JWT Keys](#generate-jwt-keys)). |
| Verification emails not received | `MOSPI_SMTP_API_URL` / `MOSPI_SMTP_AUTH_KEY` unset | Configure the MoSPI SMTP relay or wire in your own provider. |

---

## Contributing

1. Fork the repository and create a feature branch from `main`.
2. Install dev dependencies: `pip install -r requirements-dev.txt`.
3. Run the stack locally with `DEBUG=1` for hot-reload on both `web` and `celery`.
4. Keep PRs focused — UI changes, backend changes, and infra changes are easier to review separately.

---

## License

No license file is present in this repository. Until one is added, all rights are reserved by the project owners — please contact the maintainers before redistributing or using the code outside this deployment.

---

## Acknowledgments

Built for India's **Ministry of Statistics and Programme Implementation (MoSPI)** to make legacy statistical publications searchable and queryable through modern AI tooling.

Powered by open-source projects including [Django](https://www.djangoproject.com/), [SvelteKit](https://kit.svelte.dev/), [Qdrant](https://qdrant.tech/), [Docling](https://github.com/docling-project/docling), [Vanna](https://vanna.ai/), and [Ollama](https://ollama.com/).
