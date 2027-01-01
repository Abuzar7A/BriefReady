"""Tests for grounded competitor intelligence."""

import json
from types import SimpleNamespace
from unittest.mock import Mock

from app.schemas.competitor import CompetitorAnalysisRequest
from app.services import competitor_service


VALID_RESULT = {
    "project_name": "Campus Companion",
    "market_summary": "Several student productivity products serve this space.",
    "competitors": [
        {
            "name": "Example App",
            "website": "https://example.com",
            "description": "A student productivity application.",
            "strengths": ["Calendar integration"],
            "weaknesses_or_gaps": ["No verified gap found"],
            "notable_features": ["Task planning"],
            "source_urls": ["https://example.com/features"],
            "pricing_summary": "Free plan; paid pricing not publicly verified.",
            "pricing_model": "Freemium",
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


def test_extract_json_accepts_plain_and_fenced_json():
    expected = {"hello": "world"}
    assert competitor_service._extract_json(json.dumps(expected)) == expected
    assert competitor_service._extract_json(
        "```json\n" + json.dumps(expected) + "\n```"
    ) == expected


def test_analyze_competitors_returns_grounded_result(monkeypatch):
    web_source = SimpleNamespace(
        uri="https://example.com/features",
        title="Example App features",
    )
    candidate = SimpleNamespace(
        grounding_metadata=SimpleNamespace(
            grounding_chunks=[SimpleNamespace(web=web_source)]
        )
    )
    response = SimpleNamespace(
        text=json.dumps(VALID_RESULT),
        candidates=[candidate],
    )
    client = Mock()
    client.models.generate_content.return_value = response

    monkeypatch.setattr(
        competitor_service,
        "get_settings",
        lambda: SimpleNamespace(gemini_api_key="test-key", gemini_model="test-model"),
    )
    monkeypatch.setattr(
        competitor_service,
        "get_gemini_client",
        lambda: client,
    )

    request = CompetitorAnalysisRequest(
        project_name="Campus Companion",
        project_description="A platform that helps university students plan their academic lives.",
        current_features=["Task planning"],
        region="India",
    )

    result = competitor_service.analyze_competitors(request)

    assert result.project_name == "Campus Companion"
    assert result.competitors[0].name == "Example App"
    assert result.competitors[0].pricing_model == "Freemium"
    assert result.feature_comparisons[0].competitor_coverage[0].status == "yes"
    assert result.recommendations[0].priority == "high_impact"
    assert result.sources[0].url == "https://example.com/features"
    client.models.generate_content.assert_called_once()


def test_analyze_competitors_rejects_results_without_grounding(monkeypatch):
    response = SimpleNamespace(text=json.dumps(VALID_RESULT), candidates=[])
    client = Mock()
    client.models.generate_content.return_value = response

    monkeypatch.setattr(
        competitor_service,
        "get_settings",
        lambda: SimpleNamespace(gemini_api_key="test-key", gemini_model="test-model"),
    )
    monkeypatch.setattr(competitor_service, "get_gemini_client", lambda: client)

    request = CompetitorAnalysisRequest(
        project_name="Campus Companion",
        project_description="A platform that helps university students plan their academic lives.",
    )

    import pytest

    with pytest.raises(RuntimeError, match="no verifiable sources"):
        competitor_service.analyze_competitors(request)
