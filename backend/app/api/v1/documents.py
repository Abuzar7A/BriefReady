"""FastAPI router for Phase 2: PDF/DOCX document ingestion."""

from fastapi import APIRouter, File, UploadFile

from app.schemas.document import DocumentExtractionResponse
from app.services.document_service import extract_document

router = APIRouter(prefix="/documents", tags=["documents"])


@router.post(
    "/extract",
    response_model=DocumentExtractionResponse,
    summary="Extract text from an uploaded PDF or DOCX document",
)
async def extract_document_text(
    file: UploadFile = File(...),
) -> DocumentExtractionResponse:
    """Validate and extract text from a .pdf or .docx upload without executing or storing it."""
    return await extract_document(file)


"""FastAPI router for document ingestion and AI analysis."""

from fastapi import APIRouter, File, HTTPException, UploadFile

from app.schemas.analysis import DocumentAnalysis, DocumentAnalysisRequest
from app.schemas.document import DocumentExtractionResponse
from app.services.analysis_service import analyze_document
from app.services.document_service import extract_document

router = APIRouter(prefix="/documents", tags=["documents"])


@router.post(
    "/extract",
    response_model=DocumentExtractionResponse,
    summary="Extract text from an uploaded PDF or DOCX document",
)
async def extract_document_text(
    file: UploadFile = File(...),
) -> DocumentExtractionResponse:
    """Extract text from an uploaded document."""
    return await extract_document(file)


@router.post(
    "/analyze",
    response_model=DocumentAnalysis,
    summary="Analyze extracted document text using Gemini AI",
)
def analyze_document_text(
    request: DocumentAnalysisRequest,
) -> DocumentAnalysis:
    """Analyze previously extracted document text."""

    try:
        return analyze_document(request.document_text)

    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    except RuntimeError as exc:
        raise HTTPException(
            status_code=503,
            detail="AI analysis service is unavailable or not configured.",
        ) from exc

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="Gemini analysis failed. Please try again.",
        ) from exc
