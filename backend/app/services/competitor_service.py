"""Google Search-grounded competitor research using Gemini."""

import json
from datetime import datetime, timezone
from typing import Any

from google.genai import types
from pydantic import ValidationError

from app.ai.gemini_client import get_gemini_client
from app.core.config import get_settings
from app.schemas.competitor import CompetitorAnalysis, CompetitorAnalysisRequest


COMPETITOR_RESEARCH_PROMPT = """
You are BriefReady's product strategy and competitor research analyst.

Use Google Search to research real, currently available applications that solve
the same or closely related problem as the project below. Search for product
websites, official feature pages, pricing pages, and reputable product reviews.

PROJECT CONTEXT
Name: {project_name}
Description: {project_description}
Target users: {target_users}
Current features: {current_features}
Market / region: {region}

Research instructions:
- Find 3 to 5 genuinely relevant competing applications. Prefer direct competitors.
- Use current online evidence. Do not invent companies, product names, URLs, features,
  pricing, customer numbers, or weaknesses.
- Prefer official product pages for feature claims. If a weakness is not supported
  by evidence, describe it as an opportunity or unknown, not as a proven weakness.
- Distinguish direct competitors from adjacent alternatives in the description.
- Compare what the project already has with what competitors offer.
- Recommend 5 to 8 specific features that could differentiate this project.
- Recommendations must solve a real user problem or address a meaningful competitive gap.
- Avoid generic recommendations such as "make the UI better" unless made specific.
- For every recommendation explain user value, competitive gap, rationale and a practical
  implementation hint.
- Prioritize recommendations as must_have, high_impact, or innovative.
- Be honest when evidence is incomplete. Add limitations instead of guessing.
- Return ONLY valid JSON matching this exact shape:
{
  "project_name": "string",
  "market_summary": "string",
  "competitors": [
    {
      "name": "string",
      "website": "https://...",
      "description": "string",
      "strengths": ["string"],
      "weaknesses_or_gaps": ["string"],
      "notable_features": ["string"],
      "source_urls": ["https://..."]
    }
  ],
  "comparison_dimensions": ["string"],
  "recommendations": [
    {
      "name": "string",
      "priority": "must_have | high_impact | innovative",
      "user_value": "string",
      "competitive_gap": "string",
      "rationale": "string",
      "implementation_hint": "string"
    }
  ],
  "research_limitations": ["string"]
}
"""


def _grounding_sources(response: Any) -> list[dict[str, str]]:
    """Extract source titles and URLs from Gemini grounding metadata."""
    found: dict[str, dict[str, str]] = {}
    candidates = getattr(response, "candidates", None) or []

    for candidate in candidates:
        metadata = getattr(candidate, "grounding_metadata", None)
        chunks = getattr(metadata, "grounding_chunks", None) or []

        for chunk in chunks:
            web_source = getattr(chunk, "web", None)
            if not web_source:
                continue

            url = getattr(web_source, "uri", None)
            title = getattr(web_source, "title", None) or url
            if url and url.startswith(("https://", "http://")):
                found[url] = {"title": str(title), "url": url}

    return list(found.values())


def _extract_json(text: str) -> dict[str, Any]:
    """Parse JSON returned by Gemini, tolerating a surrounding code fence."""
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[-1]
    if cleaned.endswith("```"):
        cleaned = cleaned[:-3].strip()

    try:
        value = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        raise RuntimeError("Gemini returned invalid competitor analysis JSON.") from exc

    if not isinstance(value, dict):
        raise RuntimeError("Gemini returned an unexpected competitor analysis format.")

    return value


def analyze_competitors(request: CompetitorAnalysisRequest) -> CompetitorAnalysis:
    """Search the web, compare competitors, and recommend differentiating features."""
    settings = get_settings()
    if not settings.gemini_api_key:
        raise RuntimeError("Gemini API key is not configured.")

    prompt = COMPETITOR_RESEARCH_PROMPT
    for placeholder, value in {
        "{project_name}": request.project_name,
        "{project_description}": request.project_description,
        "{target_users}": request.target_users or "Not specified",
        "{current_features}": ", ".join(request.current_features) or "Not specified",
        "{region}": request.region or "Global",
    }.items():
        prompt = prompt.replace(placeholder, value)

    client = get_gemini_client()
    response = client.models.generate_content(
        model=settings.gemini_model,
        contents=prompt,
        config=types.GenerateContentConfig(
            tools=[types.Tool(google_search=types.GoogleSearch())],
            temperature=0.2,
            max_output_tokens=6000,
        ),
    )

    if not response.text:
        raise RuntimeError("Gemini returned an empty competitor research response.")

    payload = _extract_json(response.text)
    sources = _grounding_sources(response)
    payload["sources"] = sources
    payload["researched_at"] = datetime.now(timezone.utc).isoformat()

    # Avoid presenting an ungrounded competitor list as live market research.
    if not sources:
        raise RuntimeError(
            "Google Search returned no verifiable sources for this research. "
            "Please retry or check Gemini model support for Google Search grounding."
        )

    try:
        return CompetitorAnalysis.model_validate(payload)
    except ValidationError as exc:
        raise RuntimeError(
            "Gemini's competitor analysis did not match the required response format."
        ) from exc
