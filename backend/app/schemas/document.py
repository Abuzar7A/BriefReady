"""Pydantic schemas for Phase 2: PDF/DOCX document ingestion."""

from typing import Literal

from pydantic import BaseModel, Field

DocumentFileType = Literal["pdf", "docx"]
DocumentProcessingStatus = Literal["completed"]


class DocumentExtractionResponse(BaseModel):
    """Structured JSON response returned after extracting text from an uploaded document."""

    filename: str = Field(..., min_length=1)
    file_type: DocumentFileType
    extracted_text: str
    character_count: int = Field(..., ge=0)
    processing_status: DocumentProcessingStatus = "completed"
