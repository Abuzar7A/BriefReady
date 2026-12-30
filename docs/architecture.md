# BriefReady Intelligence — System Architecture

## 1. Platform Overview

**BriefReady Intelligence** transforms vague project ideas, client requirements, and uploaded project documents into structured, customizable, and budget-aware software development plans.

```mermaid
flowchart LR
    UI["React + TypeScript + Vite\nTailwind CSS + shadcn/ui + dnd-kit\n(Vercel)"]
    API["FastAPI + Pydantic v2\nREST API + Validation\n(Render)"]
    DB["PostgreSQL\nSQLAlchemy 2.0 + Alembic"]
    DOCS["Document Ingestion\nPyMuPDF + python-docx + Tesseract OCR"]
    AI["Google Gemini API\nGemini 4 Hydrogen\nStructured JSON + Pydantic"]
    MATH["Deterministic Engine\nCost, Effort, Timeline & DAG Validation"]
    EXP["Export Engine\nPDF & DOCX Brief Generator"]

    UI <-->|"HTTPS JSON (VITE_API_BASE_URL)"| API
    API <--> DB
    API --> DOCS
    API --> AI
    API --> MATH
    API --> EXP
```

## 2. Core Architectural Principles

1. **Strict Frontend / Backend Separation**: All secrets (`GEMINI_API_KEY`, `DATABASE_URL`) remain exclusively on the FastAPI backend. The React client interacts strictly through typed REST contracts under `/api/v1`.
2. **Structured AI Validation**: Every Gemini call uses dedicated module-specific prompts and enforces structured JSON output validated by Pydantic schemas before persistence or display.
3. **Deterministic Math Only**: Effort hours, sprint counts, cost ranges, dependency graph validation, and timeline schedules are computed purely deterministically in Python—never delegated to an LLM.
4. **Database-First Persistence**: Project inputs, documents, extracted requirements, clarification rounds, scope arrangements, and estimates are stored persistently in PostgreSQL.

## 3. Target Module Roadmap

| Phase | Modules Covered | Key Deliverables |
| :--- | :--- | :--- |
| **Phase 1 (Implemented)** | Module 1: Project Creation & Input | Monorepo structure, PostgreSQL-compatible SQLAlchemy + Alembic schema, FastAPI health & Project CRUD APIs, React + Tailwind + shadcn/ui workspace & intake workflow, Pytest + Playwright tests. |
| **Phase 2** | Module 2: PDF/DOCX Document Ingestion | Multipart upload, PyMuPDF text extraction, python-docx parsing, Tesseract OCR fallback, chunk storage & status tracking. |
| **Phase 3** | Modules 3–6: AI Extraction, Ambiguity, Clarification & Classification | Gemini 4 Hydrogen integration, requirement extraction, gap/ambiguity detection, adaptive Q&A loop, Academic/Startup/SMB/Enterprise classification. |
| **Phase 4** | Modules 7–8: AI Recommendations & Competitor Comparison | Recommended MVP vs optional features, structured similar-product/competitor matrix. |
| **Phase 5** | Modules 9–11: Scope Builder, Dependencies & Cost/Timeline Engine | `dnd-kit` drag-and-drop scope board, cycle-free dependency DAG manager, deterministic cost & timeline calculator. |
| **Phase 6** | Modules 12–13: Final Brief Generation & PDF/DOCX Export | Executive project brief synthesis, live editor/preview, downloadable PDF & DOCX deliverables. |

## 4. Directory Layout

```text
BriefReady/
├── backend/
│   ├── alembic/              # Database migrations
│   ├── app/
│   │   ├── ai/prompts/       # Module-specific Gemini prompts (Phase 3+)
│   │   ├── api/v1/           # Versioned FastAPI route handlers
│   │   ├── core/             # Settings, CORS, error handling
│   │   ├── db/               # SQLAlchemy engine, sessions, declarative Base
│   │   ├── models/           # ORM models
│   │   ├── schemas/          # Pydantic request/response schemas
│   │   ├── services/         # Domain logic (CRUD, ingestion, deterministic math)
│   │   └── main.py           # FastAPI application entrypoint
│   ├── tests/                # Pytest test suite
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── e2e/                  # Playwright E2E tests
│   ├── src/
│   │   ├── api/              # Typed HTTP client & API modules
│   │   ├── components/
│   │   │   ├── layout/       # App shell & navigation
│   │   │   ├── projects/     # Module 1 project intake & workspace components
│   │   │   └── ui/           # Reusable shadcn/ui components
│   │   ├── lib/              # Utilities (`cn`, formatters)
│   │   └── types/            # Shared TypeScript interfaces
│   ├── .env.example
│   ├── package.json
│   └── vercel.json
├── docs/
│   └── architecture.md
├── render.yaml
└── README.md
```
