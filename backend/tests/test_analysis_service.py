
"""Tests for the Gemini-powered document analysis service."""

from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from pydantic import ValidationError

from app.schemas.analysis import DocumentAnalysis
from app.services import analysis_service


VALID_ANALYSIS_JSON = """
{
    "executive_summary": "A platform to simplify project management.",
    "core_problem": [
        {
            "text": "Project information is scattered.",
            "classification": "explicit",
            "evidence": "Information is maintained in separate documents.",
            "confidence": "high"
        }
    ],
    "objectives": [],
    "functional_requirements": [],
    "non_functional_requirements": [],
    "stakeholders": [],
    "technical_constraints": [],
    "assumptions": [],
    "risks": [],
    "success_criteria": []
}
"""


def create_mock_client(response_text=None, side_effect=None):
    """Create a mocked Gemini client."""
    client = Mock()

    if side_effect is not None:
        client.models.generate_content.side_effect = side_effect
    else:
        client.models.generate_content.return_value = SimpleNamespace(
            text=response_text
        )

    return client


def test_analyze_document_success(monkeypatch):
    """Valid Gemini JSON should return a DocumentAnalysis object."""
    client = create_mock_client(response_text=VALID_ANALYSIS_JSON)

    monkeypatch.setattr(
        analysis_service,
        "get_settings",
        lambda: SimpleNamespace(
            gemini_api_key="test-key",
            gemini_model="test-model",
        ),
    )
    monkeypatch.setattr(
        analysis_service,
        "get_gemini_client",
        lambda: client,
    )

    result = analysis_service.analyze_document(
        "Our platform simplifies project management."
    )

    assert isinstance(result, DocumentAnalysis)
    assert result.executive_summary == (
        "A platform to simplify project management."
    )
    assert len(result.core_problem) == 1
    assert result.core_problem[0].classification == "explicit"

    client.models.generate_content.assert_called_once()
    client.close.assert_called_once()


@pytest.mark.parametrize("document_text", ["", "   ", "\n\t"])
def test_analyze_document_rejects_empty_text(document_text):
    """Empty or whitespace-only document text should be rejected."""
    with pytest.raises(ValueError, match="cannot be empty"):
        analysis_service.analyze_document(document_text)


def test_analyze_document_rejects_missing_api_key(monkeypatch):
    """Missing API credentials should fail before creating a client."""
    monkeypatch.setattr(
        analysis_service,
        "get_settings",
        lambda: SimpleNamespace(
            gemini_api_key=None,
            gemini_model="test-model",
        ),
    )

    client_factory = Mock()
    monkeypatch.setattr(
        analysis_service,
        "get_gemini_client",
        client_factory,
    )

    with pytest.raises(RuntimeError, match="not configured"):
        analysis_service.analyze_document("A valid project document.")

    client_factory.assert_not_called()


def test_analyze_document_rejects_empty_gemini_response(monkeypatch):
    """An empty Gemini response should raise RuntimeError."""
    client = create_mock_client(response_text=None)

    monkeypatch.setattr(
        analysis_service,
        "get_settings",
        lambda: SimpleNamespace(
            gemini_api_key="test-key",
            gemini_model="test-model",
        ),
    )
    monkeypatch.setattr(
        analysis_service,
        "get_gemini_client",
        lambda: client,
    )

    with pytest.raises(RuntimeError, match="empty response"):
        analysis_service.analyze_document("A valid project document.")

    client.close.assert_called_once()


def test_analyze_document_rejects_invalid_json(monkeypatch):
    """Invalid JSON from Gemini should fail Pydantic validation."""
    client = create_mock_client(response_text="This is not valid JSON.")

    monkeypatch.setattr(
        analysis_service,
        "get_settings",
        lambda: SimpleNamespace(
            gemini_api_key="test-key",
            gemini_model="test-model",
        ),
    )
    monkeypatch.setattr(
        analysis_service,
        "get_gemini_client",
        lambda: client,
    )

    with pytest.raises(ValidationError):
        analysis_service.analyze_document("A valid project document.")

    client.close.assert_called_once()


def test_analyze_document_closes_client_after_gemini_failure(monkeypatch):
    """The Gemini client should close even when generation fails."""
    client = create_mock_client(
        side_effect=RuntimeError("Simulated Gemini failure.")
    )

    monkeypatch.setattr(
        analysis_service,
        "get_settings",
        lambda: SimpleNamespace(
            gemini_api_key="test-key",
            gemini_model="test-model",
        ),
    )
    monkeypatch.setattr(
        analysis_service,
        "get_gemini_client",
        lambda: client,
    )

    with pytest.raises(RuntimeError, match="Simulated Gemini failure"):
        analysis_service.analyze_document("A valid project document.")

    client.close.assert_called_once()
