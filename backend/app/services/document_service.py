"""Document validation and in-memory text extraction for PDF and DOCX files."""

import io
import re
from pathlib import Path
from zipfile import BadZipFile

from docx import Document as DocxDocument
from docx.opc.exceptions import PackageNotFoundError
from fastapi import UploadFile, status
from pypdf import PdfReader
from pypdf.errors import FileNotDecryptedError, PdfReadError

from app.core.errors import DocumentProcessingError
from app.schemas.document import DocumentExtractionResponse, DocumentFileType

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB
_READ_CHUNK_BYTES = 1024 * 1024  # 1 MB

ALLOWED_EXTENSIONS: dict[str, DocumentFileType] = {
    ".pdf": "pdf",
    ".docx": "docx",
}

ALLOWED_MIME_TYPES: dict[DocumentFileType, set[str]] = {
    "pdf": {
        "application/pdf",
        "application/x-pdf",
        "application/octet-stream",
    },
    "docx": {
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/zip",
        "application/octet-stream",
    },
}


def _sanitize_filename(raw_filename: str | None) -> str:
    """Strip path components and reject missing filenames."""
    if not raw_filename or not raw_filename.strip():
        raise DocumentProcessingError(
            status.HTTP_400_BAD_REQUEST,
            "MISSING_FILENAME",
            "Uploaded file must include a valid filename.",
        )
    safe_name = Path(raw_filename.strip()).name
    if not safe_name or safe_name in {".", ".."}:
        raise DocumentProcessingError(
            status.HTTP_400_BAD_REQUEST,
            "INVALID_FILENAME",
            "Uploaded filename is invalid.",
        )
    return safe_name


def _validate_extension_and_mime(
    filename: str, content_type: str | None
) -> DocumentFileType:
    """Validate file extension and MIME type against .pdf and .docx allowlists."""
    ext = Path(filename).suffix.lower()
    file_type = ALLOWED_EXTENSIONS.get(ext)
    if file_type is None:
        raise DocumentProcessingError(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            "UNSUPPORTED_FILE_TYPE",
            "Unsupported file format. Only .pdf and .docx files are accepted.",
        )

    if content_type:
        normalized_mime = content_type.split(";")[0].strip().lower()
        if normalized_mime and normalized_mime not in ALLOWED_MIME_TYPES[file_type]:
            raise DocumentProcessingError(
                status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                "UNSUPPORTED_MEDIA_TYPE",
                f"MIME type '{normalized_mime}' is not valid for .{file_type} files.",
            )

    return file_type


async def _read_bounded_bytes(upload: UploadFile) -> bytes:
    """Read uploaded bytes incrementally up to MAX_UPLOAD_BYTES."""
    buffer = bytearray()
    while True:
        chunk = await upload.read(_READ_CHUNK_BYTES)
        if not chunk:
            break
        buffer.extend(chunk)
        if len(buffer) > MAX_UPLOAD_BYTES:
            raise DocumentProcessingError(
                status.HTTP_413_CONTENT_TOO_LARGE,
                "FILE_TOO_LARGE",
                "Uploaded file exceeds the 10 MB maximum size limit.",
            )

    if len(buffer) == 0:
        raise DocumentProcessingError(
            status.HTTP_400_BAD_REQUEST,
            "EMPTY_FILE",
            "Uploaded file is empty (0 bytes).",
        )

    return bytes(buffer)


def _normalize_extracted_text(text: str) -> str:
    """Clean excessive blank lines and trailing whitespace."""
    normalized = text.replace("\r\n", "\n").replace("\r", "\n")
    normalized = re.sub(r"\n{3,}", "\n\n", normalized)
    return normalized.strip()


def _extract_pdf_text(raw_bytes: bytes) -> str:
    """Extract text from an in-memory PDF document using pypdf."""
    if not raw_bytes.lstrip().startswith(b"%PDF-"):
        raise DocumentProcessingError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "CORRUPTED_DOCUMENT",
            "The uploaded file does not appear to be a valid PDF document.",
        )

    try:
        reader = PdfReader(io.BytesIO(raw_bytes), strict=False)
        if reader.is_encrypted:
            try:
                decrypt_result = reader.decrypt("")
            except Exception as exc:
                raise DocumentProcessingError(
                    status.HTTP_422_UNPROCESSABLE_CONTENT,
                    "PASSWORD_PROTECTED_PDF",
                    "This PDF is password-protected. Please upload an unlocked PDF.",
                ) from exc
            if decrypt_result == 0:
                raise DocumentProcessingError(
                    status.HTTP_422_UNPROCESSABLE_CONTENT,
                    "PASSWORD_PROTECTED_PDF",
                    "This PDF is password-protected. Please upload an unlocked PDF.",
                )

        pages_text: list[str] = []
        for page in reader.pages:
            page_text = (page.extract_text() or "").strip()
            if page_text:
                pages_text.append(page_text)
    except DocumentProcessingError:
        raise
    except FileNotDecryptedError as exc:
        raise DocumentProcessingError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "PASSWORD_PROTECTED_PDF",
            "This PDF is password-protected. Please upload an unlocked PDF.",
        ) from exc
    except (PdfReadError, ValueError, KeyError, OSError, IndexError) as exc:
        raise DocumentProcessingError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "CORRUPTED_DOCUMENT",
            "Unable to parse the PDF file. It may be corrupted or malformed.",
        ) from exc

    extracted = _normalize_extracted_text("\n\n".join(pages_text))
    if not extracted:
        raise DocumentProcessingError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "EMPTY_DOCUMENT",
            "No extractable text was found in this PDF. Image-only or blank PDFs are not supported yet.",
        )
    return extracted


def _extract_docx_text(raw_bytes: bytes) -> str:
    """Extract text from paragraphs and tables in an in-memory DOCX document."""
    if not raw_bytes.startswith((b"PK\x03\x04", b"PK\x05\x06")):
        raise DocumentProcessingError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "CORRUPTED_DOCUMENT",
            "The uploaded file does not appear to be a valid DOCX document.",
        )

    try:
        doc = DocxDocument(io.BytesIO(raw_bytes))
        blocks: list[str] = []

        for paragraph in doc.paragraphs:
            text = paragraph.text.strip()
            if text:
                blocks.append(text)

        for table in doc.tables:
            for row in table.rows:
                seen_cells: set[int] = set()
                row_values: list[str] = []
                for cell in row.cells:
                    cell_id = id(cell._tc)
                    if cell_id in seen_cells:
                        continue
                    seen_cells.add(cell_id)
                    cell_text = cell.text.strip()
                    if cell_text:
                        row_values.append(cell_text)
                if row_values:
                    blocks.append(" | ".join(row_values))
    except (PackageNotFoundError, BadZipFile, KeyError, ValueError, OSError) as exc:
        raise DocumentProcessingError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "CORRUPTED_DOCUMENT",
            "Unable to parse the DOCX file. It may be corrupted or malformed.",
        ) from exc

    extracted = _normalize_extracted_text("\n\n".join(blocks))
    if not extracted:
        raise DocumentProcessingError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "EMPTY_DOCUMENT",
            "No extractable text was found in this DOCX document.",
        )
    return extracted


async def extract_document(upload: UploadFile) -> DocumentExtractionResponse:
    """Validate an uploaded PDF/DOCX file in memory and return extracted text."""
    filename = _sanitize_filename(upload.filename)
    file_type = _validate_extension_and_mime(filename, upload.content_type)
    raw_bytes = await _read_bounded_bytes(upload)

    if file_type == "pdf":
        extracted_text = _extract_pdf_text(raw_bytes)
    else:
        extracted_text = _extract_docx_text(raw_bytes)

    return DocumentExtractionResponse(
        filename=filename,
        file_type=file_type,
        extracted_text=extracted_text,
        character_count=len(extracted_text),
        processing_status="completed",
    )
