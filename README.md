# BriefReady Intelligence

AI-powered software project planning and requirement intelligence platform that transforms vague ideas, client requirements, and project documents into structured, customizable, and budget-aware development plans.

## Architecture & Tech Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS, shadcn/ui, dnd-kit (deployed on Vercel)
- **Backend**: Python, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic (deployed on Render)
- **Database**: PostgreSQL (`psycopg` v3; SQLite local fallback supported for quick development/testing)
- **AI (Phase 3+)**: Google Gemini API (`gemini-4-hydrogen`) with strict structured JSON & Pydantic validation
- **Testing**: Pytest + Playwright

See [docs/architecture.md](docs/architecture.md) for the full architecture blueprint and phased roadmap.

## Current Status: Phase 2 (PDF/DOCX Document Ingestion)

- **Phase 1**: FastAPI `/api/v1/health` and `/api/v1/projects` CRUD endpoints, PostgreSQL-compatible SQLAlchemy ORM + Alembic migrations, and React + Tailwind + shadcn/ui Dashboard, Create Project, Projects List, and Project Details screens.
- **Phase 2**: In-memory PDF (`pypdf`) and DOCX (`python-docx`) text extraction via `POST /api/v1/documents/extract`, drag-and-drop/file-picker upload UI (`DocumentUploadCard`), file validation (`.pdf`/`.docx`, MIME check, 10 MB limit, empty/corrupted/encrypted PDF handling), and extracted text preview.

### Phase 2 Dependencies

Added to `backend/requirements.txt`:
- `pypdf>=5.0.0,<7.0.0` — PDF text extraction
- `python-docx>=1.1.0,<2.0.0` — DOCX paragraph and table text extraction
- `python-multipart>=0.0.12,<1.0.0` — FastAPI `UploadFile` multipart form support

### Document Upload API (`POST /api/v1/documents/extract`)

Accepts `multipart/form-data` with field `file` (`.pdf` or `.docx`, max 10 MB). Files are processed strictly in memory and are neither executed nor persisted to disk.

Example response (`200 OK`):

```json
{
  "filename": "project-scope.pdf",
  "file_type": "pdf",
  "extracted_text": "...",
  "character_count": 1420,
  "processing_status": "completed"
}
```

Error responses:
- `400` (`EMPTY_FILE`, `MISSING_FILENAME`, `INVALID_FILENAME`)
- `413` (`FILE_TOO_LARGE` — exceeds 10 MB)
- `415` (`UNSUPPORTED_FILE_TYPE`, `UNSUPPORTED_MEDIA_TYPE`)
- `422` (`PASSWORD_PROTECTED_PDF`, `CORRUPTED_DOCUMENT`, `EMPTY_DOCUMENT`)

### Testing Document Ingestion Locally

1. Start the backend (`uvicorn app.main:app --reload --port 8000`) and frontend (`npm run dev`).
2. Open **Document Ingestion** from the sidebar (or scroll to **Document Ingestion** inside any **Project Details** page) and upload a `.pdf` or `.docx` file.
3. Or test the endpoint directly:
   ```powershell
   curl.exe -X POST http://localhost:8000/api/v1/documents/extract -F "file=@path\to\brief.pdf"
   ```

## Local Setup

### 1. Backend (`backend/`)

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
copy .env.example .env
# Edit .env with your PostgreSQL DATABASE_URL (or keep SQLite fallback for quick local dev)
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Run backend tests:
```powershell
cd backend
.\.venv\Scripts\pytest
```

### 2. Frontend (`frontend/`)

```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```

Run Playwright E2E tests:
```powershell
cd frontend
npx playwright test
```
