"""Tests for Tavily-backed competitor intelligence."""

import json
from types import SimpleNamespace
from unittest.mock import Mock

import pytest

from app.schemas.competitor import CompetitorAnalysisRequest
from app.services import competitor_service


VALID_RESULT = {
    "project_name": "Campus Companion",
    "market_summary": "Several student productivity products serve this space.",
    "competitors": [
        {
            "name": "Example App",
            "website": "https://example.com/features",
            "description": "A student productivity application.",
            "strengths": ["Calendar integration"],
            "weaknesses_or_gaps": ["No verified gap found"],
            "notable_features": ["Task planning"],
            "source_urls": ["https://example.com/features"],
            "pricing_summary": "Not publicly verified",
            "pricing_model": "Unknown",
            "pricing_source_url": "https://example.com/pricing",
        }
    ],
    "comparison_dimensions": ["Planning", "Collaboration"],
    "feature_comparisons": [
        {
            "feature": "Task planning",
            "project_status": "yes",
            "competitor_coverage": [
                {
                    "competitor_name": "Example App",
                    "status": "yes",
                    "evidence": "Official feature page describes task planning.",
                }
            ],
            "opportunity": "Explore timetable-aware task scheduling.",
        }
    ],
    "recommendations": [
        {
            "name": "Context-aware campus timetable",
            "priority": "high_impact",
            "user_value": "Students can plan around their actual class schedule.",
            "competitive_gap": "The reviewed product pages do not establish this capability.",
            "rationale": "A campus-specific workflow may reduce manual planning.",
            "implementation_hint": "Allow timetable import and generate schedule-aware reminders.",
        }
    ],
    "research_limitations": [],
}


@pytest.fixture
def research_request():
    return CompetitorAnalysisRequest(
        project_name="Campus Companion",
        project_description="A platform that helps university students plan their academic lives.",
        current_features=["Task planning"],
        region="India",
    )


def test_extract_json_accepts_plain_and_fenced_json():
    expected = {"hello": "world"}
    assert competitor_service._extract_json(json.dumps(expected)) == expected
    assert competitor_service._extract_json(
        "```json\n" + json.dumps(expected) + "\n```"
    ) == expected

def test_extract_json_accepts_short_text_around_json():
    expected = {"hello": "world"}
    response = "Here is the analysis:\n" + json.dumps(expected) + "\nHope this helps."
    assert competitor_service._extract_json(response) == expected


def test_extract_json_reports_incomplete_json():
    with pytest.raises(RuntimeError, match="malformed or incomplete"):
        competitor_service._extract_json('{"hello": "world"')


def test_analyze_competitors_uses_tavily_then_gemini(monkeypatch, research_request):
    sources = [{"title": "Example App features", "url": "https://example.com/features"}]
    monkeypatch.setattr(
        competitor_service,
        "_search_web",
        lambda query, api_key: ("TITLE: Example App\nURL: https://example.com/features\nSNIPPET: Task planning", sources),
    )

    response = SimpleNamespace(text=json.dumps(VALID_RESULT))
    client = Mock()
    client.models.generate_content.return_value = response
    monkeypatch.setattr(
        competitor_service,
        "get_settings",
        lambda: SimpleNamespace(
            gemini_api_key="gemini-test-key",
            gemini_model="test-model",
            tavily_api_key="tavily-test-key",
        ),
    )
    monkeypatch.setattr(competitor_service, "get_gemini_client", lambda: client)

    result = competitor_service.analyze_competitors(research_request)

    assert result.project_name == "Campus Companion"
    assert result.competitors[0].name == "Example App"
    assert result.competitors[0].pricing_model == "Unknown"
    assert result.sources[0].url == "https://example.com/features"
    assert result.competitors[0].pricing_source_url is None
    client.models.generate_content.assert_called_once()
    kwargs = client.models.generate_content.call_args.kwargs
    assert kwargs["model"] == "test-model"
    assert "GoogleSearch" not in str(kwargs.get("config"))
    assert "WEB RESEARCH EVIDENCE" in kwargs["contents"]


def test_analyze_competitors_requires_both_provider_keys(monkeypatch, research_request):
    monkeypatch.setattr(
        competitor_service,
        "get_settings",
        lambda: SimpleNamespace(
            gemini_api_key="gemini-test-key",
            gemini_model="test-model",
            tavily_api_key=None,
        ),
    )
    with pytest.raises(RuntimeError, match="TAVILY_API_KEY"):
        competitor_service.analyze_competitors(research_request)


def test_search_web_maps_tavily_quota_error(monkeypatch):
    response = Mock()
    response.status_code = 429
    response.raise_for_status.side_effect = __import__("httpx").HTTPStatusError(
        "quota", request=Mock(), response=response
    )
    monkeypatch.setattr(competitor_service.httpx, "post", Mock(return_value=response))

    with pytest.raises(RuntimeError, match="Tavily usage"):
        competitor_service._search_web("test query", "test-key")


def test_search_web_extracts_sources_and_snippets(monkeypatch):
    response = Mock()
    response.raise_for_status.return_value = None
    response.json.return_value = {
        "results": [
            {
                "title": "Example",
                "url": "https://example.com",
                "content": "Example product feature evidence",
            },
            {
                "title": "Duplicate",
                "url": "https://example.com",
                "content": "Duplicate URL",
            },
        ]
    }
    monkeypatch.setattr(competitor_service.httpx, "post", Mock(return_value=response))

    context, sources = competitor_service._search_web("test query", "test-key")

    assert "Example product feature evidence" in context
    assert sources == [{"title": "Example", "url": "https://example.com"}]
