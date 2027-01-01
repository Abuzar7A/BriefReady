"""Tavily-search-backed competitor research using Gemini for analysis."""

import json
from datetime import datetime, timezone
from typing import Any

import httpx
from google.genai import types
from pydantic import ValidationError

from app.ai.gemini_client import get_gemini_client
from app.core.config import get_settings
from app.schemas.competitor import CompetitorAnalysis, CompetitorAnalysisRequest


TAVILY_SEARCH_URL = "https://api.tavily.com/search"

COMPETITOR_RESEARCH_PROMPT = """
You are BriefReady's product strategy and competitor research analyst.

Use ONLY the web research evidence supplied below. It was retrieved from a separate
web search provider. Do not claim to have performed additional web searches.

PROJECT CONTEXT
Name: {project_name}
Description: {project_description}
Target users: {target_users}
Current features: {current_features}
Market / region: {region}
Research mode: {mode}

WEB RESEARCH EVIDENCE
{web_research_context}

Research instructions:
- Find up to 4 to 6 genuinely relevant competing applications where the supplied evidence supports that many. Prefer direct competitors, then clearly label adjacent alternatives. Do not pad the list.
- Research each product using only the supplied evidence. Search snippets may be incomplete; clearly state limitations.
- For each competitor, report pricing_summary and pricing_model. Include exact prices only when the supplied evidence explicitly shows a current official pricing source; otherwise say "Not publicly verified". Never infer a price.
- Build a normalized feature_comparisons matrix with 5 to 10 meaningful capabilities where evidence supports them. Each row must include project_status (yes/partial/no/unknown), competitor_coverage entries for each discovered competitor (competitor_name, status yes/partial/no/unknown, evidence), and an actionable opportunity. Derive project_status only from the supplied project description and current_features. Use unknown rather than assuming a feature is absent.
- Do not invent companies, product names, URLs, features, pricing, customer numbers, or weaknesses.
- Prefer official product pages for feature claims. If a weakness is not supported by evidence, describe it as an opportunity or unknown, not as a proven weakness.
- Every website, source_urls and pricing_source_url must be an exact URL from the supplied evidence. Do not construct URLs.
- Distinguish direct competitors from adjacent alternatives in the description.
- If mode is "client": focus on direct competitors serving the same client use case. Compare each competitor against the client's stated requirements and current features. For each competitor, identify matches_client, client_gaps, and differentiation_opportunities. Do not claim the client has a feature unless the supplied brief supports it.
- If mode is "personal": research the idea's product space broadly, including direct competitors, adjacent products and open-source tools where evidence exists. Explain what the user can learn from each product.
- For every competitor, return 2 to 5 specific feature_inspirations where evidence supports them.
- Recommend 5 to 8 specific features that could improve or differentiate this project.
- Recommendations must solve a real user problem or address a meaningful competitive gap.
- For every recommendation explain user value, competitive gap, rationale and a practical implementation hint.
- Prioritize recommendations as must_have, high_impact, or innovative.
- Be honest when evidence is incomplete. Add limitations instead of guessing.
- Return ONLY valid JSON matching this exact shape:
{
  "project_name": "string",
  "market_summary": "string",
  "competitors": [
    {
      "name": "string",
      "website": "https://... or null",
      "description": "string",
      "strengths": ["string"],
      "weaknesses_or_gaps": ["string"],
      "notable_features": ["string"],
      "source_urls": ["https://..."],
      "pricing_summary": "string",
      "pricing_model": "string",
      "pricing_source_url": "https://... or null",
      "feature_inspirations": ["string"],
      "matches_client": ["string"],
      "client_gaps": ["string"],
      "differentiation_opportunities": ["string"]
    }
  ],
  "comparison_dimensions": ["string"],
  "feature_comparisons": [
    {
      "feature": "string",
      "project_status": "yes | partial | no | unknown",
      "competitor_coverage": [
        {
          "competitor_name": "string",
          "status": "yes | partial | no | unknown",
          "evidence": "string"
        }
      ],
      "opportunity": "string"
    }
  ],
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


def _search_web(query: str, api_key: str) -> tuple[str, list[dict[str, str]]]:
    """Retrieve a compact, source-linked evidence pack from Tavily."""
    try:
        response = httpx.post(
            TAVILY_SEARCH_URL,
            json={
                "api_key": api_key,
                "query": query,
                "search_depth": "basic",
                "topic": "general",
                "max_results": 10,
                "include_answer": False,
                "include_raw_content": False,
            },
            timeout=25.0,
        )
        response.raise_for_status()
        data = response.json()
    except httpx.TimeoutException as exc:
        raise RuntimeError("Web research timed out. Please try again.") from exc
    except httpx.HTTPStatusError as exc:
        status = exc.response.status_code
        if status == 429:
            raise RuntimeError(
                "The web research provider's monthly credits or request limit have been reached. "
                "Check your Tavily usage and try again after the quota resets."
            ) from exc
        if status in (401, 403):
            raise RuntimeError(
                "The Tavily API key was rejected. Check TAVILY_API_KEY in the backend environment."
            ) from exc
        raise RuntimeError(
            f"The web research provider returned HTTP {status}. Please try again later."
        ) from exc
    except (httpx.RequestError, ValueError) as exc:
        raise RuntimeError("Could not connect to the web research provider.") from exc

    results = data.get("results") or []
    sources: list[dict[str, str]] = []
    evidence_parts: list[str] = []
    seen_urls: set[str] = set()

    for item in results:
        url = item.get("url")
        if not isinstance(url, str) or not url.startswith(("https://", "http://")):
            continue
        if url in seen_urls:
            continue
        seen_urls.add(url)
        title = str(item.get("title") or url)
        content = str(item.get("content") or "").strip()
        sources.append({"title": title, "url": url})
        if content:
            evidence_parts.append(
                f"TITLE: {title}\nURL: {url}\nSNIPPET: {content[:1600]}"
            )

    if not sources:
        raise RuntimeError(
            "Web research returned no usable sources. Try a more specific project description."
        )

    return "\n\n---\n\n".join(evidence_parts), sources


def _extract_json(text: str) -> dict[str, Any]:
    """Parse Gemini JSON, tolerating fences or brief text around the JSON object."""
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[-1]
    if cleaned.endswith("```"):
        cleaned = cleaned[:-3].strip()

    # Some model responses include a short preamble or trailing explanation even
    # when JSON output was requested. Isolate the outermost object before parsing.
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start >= 0 and end > start:
        cleaned = cleaned[start : end + 1]

    try:
        value = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        raise RuntimeError(
            "Gemini returned malformed or incomplete competitor analysis JSON. "
            "Please retry the analysis."
        ) from exc

    if not isinstance(value, dict):
        raise RuntimeError("Gemini returned an unexpected competitor analysis format.")

    return value


def analyze_competitors(request: CompetitorAnalysisRequest) -> CompetitorAnalysis:
    """Search the web with Tavily, analyze evidence with Gemini, and compare products."""
    settings = get_settings()
    if not settings.gemini_api_key:
        raise RuntimeError("Gemini API key is not configured.")
    if not settings.tavily_api_key:
        raise RuntimeError(
            "Web research is not configured. Add TAVILY_API_KEY to the backend environment."
        )

    # Tavily rejects search queries longer than 400 characters.
    # Keep the search query concise; the full project context is sent to Gemini below.
    query = (
        f"Competitors and software alternatives for {request.project_name}. "
        f"Description: {request.project_description}. "
        f"Target users: {request.target_users or 'not specified'}. "
        f"Region: {request.region or 'global'}."
    )[:400]
    web_research_context, sources = _search_web(query, settings.tavily_api_key)

    prompt = COMPETITOR_RESEARCH_PROMPT
    replacements = {
        "{project_name}": request.project_name,
        "{project_description}": request.project_description,
        "{target_users}": request.target_users or "Not specified",
        "{current_features}": ", ".join(request.current_features) or "Not specified",
        "{region}": request.region or "Global",
        "{mode}": request.mode,
        "{web_research_context}": web_research_context,
    }
    for placeholder, value in replacements.items():
        prompt = prompt.replace(placeholder, value)

    client = get_gemini_client()
    response = client.models.generate_content(
        model=settings.gemini_model,
        contents=prompt,
        config=types.GenerateContentConfig(
            temperature=0.2,
            max_output_tokens=5000,
            response_mime_type="application/json",
        ),
    )

    if not response.text:
        raise RuntimeError("Gemini returned an empty competitor research response.")

    payload = _extract_json(response.text)
    payload["sources"] = sources
    payload["researched_at"] = datetime.now(timezone.utc).isoformat()

    # Only expose URLs actually returned by the search provider.
    allowed_urls = {source["url"] for source in sources}
    for competitor in payload.get("competitors", []):
        competitor["source_urls"] = [
            url for url in competitor.get("source_urls", []) if url in allowed_urls
        ]
        if competitor.get("website") not in allowed_urls:
            competitor["website"] = None
        if competitor.get("pricing_source_url") not in allowed_urls:
            competitor["pricing_source_url"] = None

    try:
        return CompetitorAnalysis.model_validate(payload)
    except ValidationError as exc:
        raise RuntimeError(
            "Gemini's competitor analysis did not match the required response format."
        ) from exc
