<!--
  BriefReady — project documentation
  Keep this README aligned with shipped functionality.
-->

<div align="center">

# BriefReady

### Turn project ideas into clear, actionable briefs.

**An AI-assisted workspace for understanding project requirements, analysing documents, and researching competitors — before you commit to building.**

<br />

![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/API-FastAPI-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/Frontend-React-61DAFB?logo=react&logoColor=20232A)
![TypeScript](https://img.shields.io/badge/Language-TypeScript-3178C6?logo=typescript&logoColor=white)
![Gemini](https://img.shields.io/badge/AI-Google%20Gemini-4285F4?logo=googlegemini&logoColor=white)
![Tavily](https://img.shields.io/badge/Research-Tavily-6C5CE7)
![License](https://img.shields.io/badge/License-Not%20specified-lightgrey)

<br />

[Overview](#-why-briefready) · [Features](#-what-you-can-do) · [How it works](#-how-it-works) · [Run locally](#-run-locally) · [API](#-api-reference) · [Roadmap](#-roadmap)

</div>

---

## ✨ Why BriefReady?

A project often starts with a rough idea, a client message, or a document full of requirements. Turning that information into a useful plan takes time — and important details can be missed.

**BriefReady helps make that first step more structured.**

Use it to:
- Capture and organise software project ideas.
- Extract text from project documents.
- Generate an AI-assisted analysis of project requirements.
- Research competing products using web evidence.
- Compare competitor capabilities and identify product gaps.
- Save selected feature recommendations to a project workspace.

BriefReady is designed to support early product discovery and planning. AI-generated results should be reviewed before being used for business or implementation decisions.

## 🚀 What you can do

### 1. Organise projects
- Create, view, search, update, and delete project records.
- Keep project details and objectives in a central workspace.
- Track saved projects from the dashboard and project views.

### 2. Bring in project information
- Upload PDF and DOCX documents.
- Extract document text for review.
- Paste project information directly into the intake workflow.
- Analyse extracted or supplied text with Google Gemini.

**Document handling:** the extraction endpoint processes uploaded files in memory. The current document extraction flow does not provide permanent file storage.

### 3. Explore the competitive landscape
- Run competitor research in a dedicated workspace.
- Choose a client-focused or personal-idea research mode.
- Discover relevant products and alternatives with Tavily.
- Analyse evidence with Google Gemini.
- Review competitor descriptions, strengths, gaps, features, and available pricing evidence.
- Compare feature coverage across competitors.
- Explore differentiation opportunities and prioritised feature recommendations.
- Save selected recommendations to an existing project or create a project from the research context.

Research quality depends on the sources returned by the search provider. Pricing and product claims should be checked against the linked source before making decisions.

## 🧭 How it works

BriefReady separates web discovery from AI analysis:

1. **Input** — provide a project description, target users, current features, region, or document text.
2. **Research** — for competitor analysis, the backend sends a focused query to Tavily and collects source URLs and snippets.
3. **Analyse** — Google Gemini turns the supplied context into structured analysis.
4. **Validate** — Pydantic validates the generated response against the backend schema.
5. **Review** — the frontend presents the result for the user to inspect.
6. **Save** — selected competitor recommendations can be added to a project’s objectives.

The model is instructed to use the supplied research evidence rather than claim unsupported searches. Competitor URLs are restricted to URLs returned by the research step.

## 🏗️ Architecture

```mermaid
flowchart TD
    U[User] --> FE[React + TypeScript frontend]
    FE -->|REST / JSON| API[FastAPI backend]
    API --> DB[(SQL database)]
    API --> DOC[PDF / DOCX text extraction]
    API --> GEM[Google Gemini]
    API --> TAV[Tavily Search]
    TAV -->|Source URLs and snippets| API
    GEM -->|Structured analysis| API
    API -->|Validated response| FE
```

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React, TypeScript, Vite | Workspace, project intake, document and competitor views |
| Styling / UI | Tailwind CSS, Radix UI components | Responsive interface and reusable UI |
| Backend | Python, FastAPI | REST endpoints and application services |
| Validation | Pydantic v2 | Request and AI-response validation |
| Database | SQLAlchemy, Alembic | Project persistence and schema migrations |
| Local database | SQLite | Convenient local development configuration |
| Production database | PostgreSQL | Database service configured for deployment |
| Document extraction | pypdf, python-docx | PDF and DOCX text extraction |
| AI analysis | Google Gemini API | Document and competitor analysis |
| Web research | Tavily Search API | Evidence and source discovery |
| Backend deployment | Render configuration | Backend service and database deployment |

For a deeper codebase overview, see [docs/architecture.md](docs/architecture.md).

## 🧰 Tech stack

**Frontend**
- React 19
- TypeScript
- Vite
- Tailwind CSS
- Radix UI
- Lucide React

**Backend**
- Python
- FastAPI
- SQLAlchemy 2
- Alembic
- Pydantic 2
- HTTPX

**AI and research**
- Google GenAI SDK
- Google Gemini
- Tavily Search API

**Testing**
- Pytest
- HTTPX test client support
- Playwright

## ⚙️ Run locally

### Prerequisites

Install the following before starting:

- Python 3.11 or newer
- Node.js and npm
- Git
- A Google Gemini API key
- A Tavily API key (required for competitor research)

### 1. Clone the repository

```bash
git clone https://github.com/Abuzar7A/BriefReady.git
cd BriefReady
```

### 2. Configure and start the backend

From the repository root:

**Windows PowerShell**

```powershell
cd backend
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
```

Open `backend/.env` and configure the values:

```dotenv
APP_NAME=BriefReady Intelligence API
ENVIRONMENT=development
LOG_LEVEL=INFO
API_V1_PREFIX=/api/v1

CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

# SQLite is suitable for local development.
DATABASE_URL=sqlite:///./briefready_dev.db

# Add your own provider credentials.
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
TAVILY_API_KEY=your_tavily_api_key
```

Use a Gemini model that is currently available to your Google AI Studio project. The model shown above is the repository's example value; change it if it is unavailable to your account.

Start the API:

```powershell
uvicorn app.main:app --reload --port 8000
```

The API should be available at:

- API base: `http://localhost:8000`
- Interactive API docs: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/api/v1/health`

If your local configuration uses PostgreSQL instead of SQLite, set `DATABASE_URL` to your PostgreSQL connection string and run the migrations before starting the server:

```powershell
alembic upgrade head
```

### 3. Configure and start the frontend

Open a second terminal from the repository root:

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

The frontend environment file should contain:

```dotenv
VITE_API_BASE_URL=http://localhost:8000
```

Open the local Vite URL printed in the terminal (normally `http://localhost:5173`).

### 4. Build and test

**Frontend production build**

```powershell
cd frontend
npm run build
```

**Frontend type check**

```powershell
npm run typecheck
```

**Backend tests**

```powershell
cd backend
python -m pytest
```

**Playwright end-to-end tests**

```powershell
cd frontend
npx playwright install
npx playwright test
```

A command being documented here does not imply that every test suite has passed in every environment. Run the checks locally before treating a release as verified.

## 🔌 API reference

The backend exposes versioned REST endpoints under `/api/v1`.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Check API and database health |
| POST | `/projects` | Create a project |
| GET | `/projects` | List projects; supports search, status, limit, and offset |
| GET | `/projects/{project_id}` | Retrieve a project |
| PATCH | `/projects/{project_id}` | Update a project |
| DELETE | `/projects/{project_id}` | Delete a project |
| POST | `/documents/extract` | Extract text from an uploaded PDF or DOCX |
| POST | `/documents/analyze` | Analyse supplied document text with Gemini |
| POST | `/competitors/analyze` | Research competitors and generate feature recommendations |

Interactive request and response schemas are available from the FastAPI Swagger UI at `/docs`.

## 🔐 Environment variables and security

| Variable | Used by | Description |
|---|---|---|
| `DATABASE_URL` | Backend | Database connection string |
| `GEMINI_API_KEY` | Backend | Google Gemini authentication |
| `GEMINI_MODEL` | Backend | Gemini model identifier |
| `TAVILY_API_KEY` | Backend | Tavily Search authentication |
| `CORS_ORIGINS` | Backend | Allowed frontend origins |
| `VITE_API_BASE_URL` | Frontend | Backend API base URL |

**Security essentials**
- Keep Gemini and Tavily keys on the backend only.
- Never add provider secrets to `VITE_*` variables.
- Never commit `.env` files or real API credentials.
- Configure production secrets in the hosting provider's environment settings.
- Set production CORS origins to the actual frontend domain(s), not unrestricted origins.

## 📁 Repository structure

```text
BriefReady/
├── backend/
│   ├── alembic/                 # Database migrations
│   ├── app/
│   │   ├── ai/                  # AI client and prompt logic
│   │   ├── api/v1/               # Versioned API routes
│   │   ├── core/                 # Configuration and application settings
│   │   ├── db/                   # Database setup and sessions
│   │   ├── models/               # SQLAlchemy models
│   │   ├── schemas/              # Pydantic schemas
│   │   └── services/             # Project, document and competitor services
│   ├── tests/                    # Backend tests
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/                  # Typed API client
│   │   ├── components/           # Workspace and UI components
│   │   ├── lib/                  # Shared utilities
│   │   └── types/                # TypeScript types
│   ├── e2e/                      # Browser tests
│   ├── .env.example
│   └── package.json
├── docs/
│   └── architecture.md
├── render.yaml
└── README.md
```

## 🗺️ Roadmap

The following are improvement areas, not claims that these capabilities are already complete:

- [ ] Add richer project requirement extraction and structured editing workflows.
- [ ] Improve persistence and history for document analyses and competitor research runs.
- [ ] Add stronger automated end-to-end coverage for the main user journeys.
- [ ] Improve research observability, source quality checks, and graceful provider-failure handling.
- [ ] Expand deployment documentation and operational monitoring.

## ⚠️ Current limitations

- AI output can be incomplete or incorrect; review important findings and source links.
- Competitor research depends on Tavily availability, search results, and configured API quotas.
- Exact pricing may not be publicly available or verifiable for every competitor.
- Document extraction is text-based; scanned PDFs may not produce useful extracted text.
- Uploaded source files are processed in memory by the extraction endpoint rather than stored as a document library.
- Provider API keys and a working backend configuration are required for AI-powered features.

## 🤝 Contributing

Contributions, bug reports, and practical suggestions are welcome.

1. Fork the repository.
2. Create a focused branch for your change.
3. Make the change and run the relevant checks.
4. Open a pull request with a clear description, screenshots for UI changes, and test notes.

Please avoid committing secrets, local databases, virtual environments, build output, or uploaded user documents.

## 📄 License

No license has been specified in this repository yet. Until a license is added, assume that standard copyright applies and that reuse or redistribution is not automatically permitted.

---

<div align="center">

**BriefReady** · Make the next step clearer.

<sub>Built to make early project discovery more structured, evidence-aware, and actionable.</sub>

</div>
