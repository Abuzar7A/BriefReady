"""Tests for Phase 2: PDF/DOCX document ingestion and text extraction."""

import io

from docx import Document as DocxDocument
from fastapi.testclient import TestClient
from pypdf import PdfReader, PdfWriter

from app.services.document_service import MAX_UPLOAD_BYTES


def _build_minimal_pdf(text: str) -> bytes:
    """Create a valid single-page PDF 1.4 document with extractable text."""
    escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    stream = f"BT\n/F1 12 Tf\n72 720 Td\n({escaped}) Tj\nET\n".encode("latin-1")
    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        (
            b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            b"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n"
        ),
        b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
        (
            f"5 0 obj\n<< /Length {len(stream)} >>\nstream\n".encode("latin-1")
            + stream
            + b"endstream\nendobj\n"
        ),
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(out))
        out.extend(obj)
    xref_pos = len(out)
    out.extend(f"xref\n0 {len(offsets)}\n".encode("latin-1"))
    out.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        out.extend(f"{offset:010d} 00000 n \n".encode("latin-1"))
    out.extend(
        (
            f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\n"
            f"startxref\n{xref_pos}\n%%EOF\n"
        ).encode("latin-1")
    )
    return bytes(out)


def _build_docx_bytes(paragraphs: list[str], table_rows: list[list[str]] | None = None) -> bytes:
    """Create a valid in-memory DOCX document."""
    doc = DocxDocument()
    for para in paragraphs:
        doc.add_paragraph(para)
    if table_rows:
        table = doc.add_table(rows=len(table_rows), cols=len(table_rows[0]))
        for r_idx, row in enumerate(table_rows):
            for c_idx, cell_val in enumerate(row):
                table.cell(r_idx, c_idx).text = cell_val
    buffer = io.BytesIO()
    doc.save(buffer)
    return buffer.getvalue()


def test_extract_pdf_success(client: TestClient) -> None:
    """Valid PDF upload returns extracted text and structured metadata."""
    pdf_bytes = _build_minimal_pdf("BriefReady Phase 2 PDF specification text")

    response = client.post(
        "/api/v1/documents/extract",
        files={"file": ("requirements.pdf", pdf_bytes, "application/pdf")},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["filename"] == "requirements.pdf"
    assert payload["file_type"] == "pdf"
    assert "BriefReady Phase 2 PDF specification text" in payload["extracted_text"]
    assert payload["character_count"] == len(payload["extracted_text"])
    assert payload["processing_status"] == "completed"


def test_extract_docx_with_paragraphs_and_tables(client: TestClient) -> None:
    """Valid DOCX upload extracts paragraphs and table rows and sanitizes filename."""
    docx_bytes = _build_docx_bytes(
        paragraphs=["Client Project Brief", "Must support role-based access control."],
        table_rows=[["Module", "Priority"], ["Document Ingestion", "Must Have"]],
    )

    response = client.post(
        "/api/v1/documents/extract",
        files={
            "file": (
                "../../nested/client-brief.docx",
                docx_bytes,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["filename"] == "client-brief.docx"
    assert payload["file_type"] == "docx"
    assert "Client Project Brief" in payload["extracted_text"]
    assert "Document Ingestion | Must Have" in payload["extracted_text"]
    assert payload["character_count"] == len(payload["extracted_text"])
    assert payload["processing_status"] == "completed"


def test_extract_rejects_empty_zero_byte_file(client: TestClient) -> None:
    """Zero-byte files are rejected with 400 EMPTY_FILE."""
    response = client.post(
        "/api/v1/documents/extract",
        files={"file": ("empty.pdf", b"", "application/pdf")},
    )

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "EMPTY_FILE"


def test_extract_rejects_blank_pdf_and_blank_docx(client: TestClient) -> None:
    """Documents with no extractable text return 422 EMPTY_DOCUMENT."""
    writer = PdfWriter()
    writer.add_blank_page(width=612, height=792)
    blank_pdf = io.BytesIO()
    writer.write(blank_pdf)

    pdf_res = client.post(
        "/api/v1/documents/extract",
        files={"file": ("blank.pdf", blank_pdf.getvalue(), "application/pdf")},
    )
    assert pdf_res.status_code == 422
    assert pdf_res.json()["error"]["code"] == "EMPTY_DOCUMENT"

    blank_docx = _build_docx_bytes(paragraphs=[])
    docx_res = client.post(
        "/api/v1/documents/extract",
        files={
            "file": (
                "blank.docx",
                blank_docx,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert docx_res.status_code == 422
    assert docx_res.json()["error"]["code"] == "EMPTY_DOCUMENT"


def test_extract_rejects_password_protected_pdf(client: TestClient) -> None:
    """Encrypted PDFs requiring a password return 422 PASSWORD_PROTECTED_PDF."""
    base_pdf = _build_minimal_pdf("Confidential brief")
    reader = PdfReader(io.BytesIO(base_pdf))
    writer = PdfWriter()
    for page in reader.pages:
        writer.add_page(page)
    writer.encrypt("secret123")
    encrypted_buf = io.BytesIO()
    writer.write(encrypted_buf)

    response = client.post(
        "/api/v1/documents/extract",
        files={"file": ("locked.pdf", encrypted_buf.getvalue(), "application/pdf")},
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "PASSWORD_PROTECTED_PDF"


def test_extract_rejects_corrupted_documents(client: TestClient) -> None:
    """Corrupted PDF and DOCX payloads return 422 CORRUPTED_DOCUMENT."""
    bad_pdf = client.post(
        "/api/v1/documents/extract",
        files={"file": ("broken.pdf", b"%PDF-1.4\ncorrupted-bytes", "application/pdf")},
    )
    assert bad_pdf.status_code == 422
    assert bad_pdf.json()["error"]["code"] == "CORRUPTED_DOCUMENT"

    bad_docx = client.post(
        "/api/v1/documents/extract",
        files={
            "file": (
                "broken.docx",
                b"not-a-zip-archive",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert bad_docx.status_code == 422
    assert bad_docx.json()["error"]["code"] == "CORRUPTED_DOCUMENT"


def test_extract_rejects_unsupported_extensions_and_mime_types(client: TestClient) -> None:
    """Unsupported extensions and mismatched MIME types return 415."""
    txt_res = client.post(
        "/api/v1/documents/extract",
        files={"file": ("notes.txt", b"Plain text notes", "text/plain")},
    )
    assert txt_res.status_code == 415
    assert txt_res.json()["error"]["code"] == "UNSUPPORTED_FILE_TYPE"

    bad_mime_res = client.post(
        "/api/v1/documents/extract",
        files={"file": ("notes.pdf", b"%PDF-1.4\n...", "text/plain")},
    )
    assert bad_mime_res.status_code == 415
    assert bad_mime_res.json()["error"]["code"] == "UNSUPPORTED_MEDIA_TYPE"


def test_extract_rejects_oversized_file(client: TestClient) -> None:
    """Files larger than 10 MB are rejected with 413 FILE_TOO_LARGE."""
    oversized = b"%PDF-1.4\n" + (b"0" * MAX_UPLOAD_BYTES)

    response = client.post(
        "/api/v1/documents/extract",
        files={"file": ("huge.pdf", oversized, "application/pdf")},
    )

    assert response.status_code == 413
    assert response.json()["error"]["code"] == "FILE_TOO_LARGE"
