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
