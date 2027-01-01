
"""Tavily-search-backed competitor research using Gemini for analysis."""

import json
import logging
from datetime import datetime, timezone
from typing import Any

import httpx
from google.genai import types
from pydantic import BaseModel, Field, ValidationError

from app.ai.gemini_client import get_gemini_client
from app.core.config import get_settings
from app.schemas.competitor import (
    CompetitorAnalysis,
    CompetitorAnalysisRequest,
    CompetitorItem,
    FeatureComparison,
    FeatureRecommendation,
)

logger = logging.getLogger(__name__)

TAVILY_SEARCH_URL = "https://api.tavily.com/search"


class GeminiCompetitorAnalysis(BaseModel):
    """Structured response expected from Gemini."""

    project_name: str
    market_summary: str
    competitors: list[CompetitorItem] = Field(default_factory=list)
    comparison_dimensions: list[str] = Field(default_factory=list)
    feature_comparisons: list[FeatureComparison] = Field(default_factory=list)
    recommendations: list[FeatureRecommendation] = Field(default_factory=list)
    research_limitations: list[str] = Field(default_factory=list)


COMPETITOR_RESEARCH_PROMPT = """
You are BriefReady's product strategy and competitor research analyst.

Use ONLY the web research evidence supplied below.
Do not claim to have performed additional web searches.

PROJECT CONTEXT
Name: {project_name}
Description: {project_description}
Target users: {target_users}
Current features: {current_features}
Market / region: {region}
Research mode: {mode}

WEB RESEARCH EVIDENCE
{web_research_context}

RESEARCH INSTRUCTIONS

1. Find up to 4-6 genuinely relevant competitors where evidence
supports that many. Prefer direct competitors over adjacent alternatives.
Do not pad the list.

2. Never invent companies, product names, URLs, features, pricing,
customer numbers or weaknesses.

3. For every competitor provide:
- name
- website
- description
- strengths
- weaknesses_or_gaps
- notable_features
- source_urls
- pricing_summary
- pricing_model
- pricing_source_url
- feature_inspirations
- matches_client
- client_gaps
- differentiation_opportunities

4. Exact pricing must only be reported when official evidence
explicitly supports it. Otherwise use "Not publicly verified".

5. Build 5-10 meaningful feature comparison dimensions where evidence
supports them.

Each comparison must contain:
- feature
- project_status: yes, partial, no or unknown
- competitor_coverage
- opportunity

Each competitor coverage entry must contain:
- competitor_name
- status: yes, partial, no or unknown
- evidence

6. Derive project_status only from the supplied project description
and current_features. Never assume an unmentioned feature is absent.

7. Every website, source_urls and pricing_source_url must be an
exact URL from the supplied research evidence.

8. Provide 2-5 specific feature inspirations per competitor where
evidence supports them.

9. Recommend 5-8 specific features that could improve the project.

Each recommendation must contain:
- name
- priority: must_have, high_impact or innovative
- user_value
- competitive_gap
- rationale
- implementation_hint

10. If mode is client, focus on the client's stated requirements,
matches_client, client_gaps and differentiation_opportunities.

11. If mode is personal, include relevant direct competitors,
adjacent products and open-source alternatives where evidence exists.

12. Be honest about missing evidence. Use unknown and explain
limitations rather than guessing.

13. Return complete valid JSON matching the configured response schema.
Do not include Markdown fences or explanations outside the JSON.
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
        raise RuntimeError(
            "Web research timed out. Please try again."
        ) from exc

    except httpx.HTTPStatusError as exc:
        status = exc.response.status_code

        # Log the provider response safely for diagnosis.
        # Never log the request payload or API key.
        response_text = getattr(exc.response, "text", "")

        if not isinstance(response_text, str):
            response_text = "<response body unavailable>"

        logger.error(
            "Tavily API error: HTTP %s | Response: %s",
            status,
            response_text[:2000],
        )

        if status == 429:
            raise RuntimeError(
                "The web research provider's monthly credits or request "
                "limit have been reached. Check your Tavily usage."
            ) from exc

        if status in (401, 403):
            raise RuntimeError(
                "The Tavily API key was rejected. Check TAVILY_API_KEY."
            ) from exc

        raise RuntimeError(
            f"The web research provider returned HTTP {status}."
        ) from exc

    except (httpx.RequestError, ValueError) as exc:
        raise RuntimeError(
            "Could not connect to the web research provider."
        ) from exc

    results = data.get("results") or []

    sources: list[dict[str, str]] = []
    evidence_parts: list[str] = []
    seen_urls: set[str] = set()

    for item in results:
        url = item.get("url")

        if not isinstance(url, str):
            continue

        if not url.startswith(("https://", "http://")):
            continue

        if url in seen_urls:
            continue

        seen_urls.add(url)

        title = str(item.get("title") or url)
        content = str(item.get("content") or "").strip()

        sources.append({
            "title": title,
            "url": url,
        })

        if content:
            evidence_parts.append(
                f"TITLE: {title}\n"
                f"URL: {url}\n"
                f"SNIPPET: {content[:1600]}"
            )

    if not sources:
        raise RuntimeError(
            "Web research returned no usable sources. "
            "Try a more specific project description."
        )

    return "\n\n---\n\n".join(evidence_parts), sources


def _extract_json(text: str) -> dict[str, Any]:
    """Parse Gemini JSON, tolerating surrounding Markdown fences."""

    cleaned = text.strip()

    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[-1]

    if cleaned.endswith("```"):
        cleaned = cleaned[:-3].strip()

    try:
        value = json.loads(cleaned)

    except json.JSONDecodeError as exc:
        raise RuntimeError(
            "Gemini returned invalid competitor analysis JSON."
        ) from exc

    if not isinstance(value, dict):
        raise RuntimeError(
            "Gemini returned an unexpected competitor analysis format."
        )

    return value


def _build_prompt(
    request: CompetitorAnalysisRequest,
    web_research_context: str,
) -> str:
    """Build the research prompt from project context and Tavily evidence."""

    replacements = {
        "{project_name}": request.project_name,
        "{project_description}": request.project_description,
        "{target_users}": request.target_users or "Not specified",
        "{current_features}": ", ".join(request.current_features) or "Not specified",
        "{region}": request.region or "Global",
        "{mode}": request.mode,
        "{web_research_context}": web_research_context,
    }

    prompt = COMPETITOR_RESEARCH_PROMPT

    for placeholder, value in replacements.items():
        prompt = prompt.replace(placeholder, value)

    return prompt


def _generate_analysis(
    prompt: str,
    model: str,
) -> GeminiCompetitorAnalysis:
    """Generate structured competitor research with one retry."""

    client = get_gemini_client()
    retry_instruction = ""

    for attempt in range(2):
        current_prompt = prompt + retry_instruction

        try:
            response = client.models.generate_content(
                model=model,
                contents=current_prompt,
                config=types.GenerateContentConfig(
                    temperature=0.2,
                    max_output_tokens=8192,
                    response_mime_type="application/json",
                    response_schema=GeminiCompetitorAnalysis,
                ),
            )

            # Some test mocks and response wrappers expose only response.text.
            # Real Gemini responses normally include candidates.
            candidates = getattr(response, "candidates", None) or []

            if candidates:
                candidate = candidates[0]
                finish_reason = getattr(candidate, "finish_reason", None)

                finish_reason_name = getattr(
                    finish_reason,
                    "name",
                    str(finish_reason) if finish_reason is not None else "UNKNOWN",
                )

                logger.info(
                    "Competitor research attempt %s: finish_reason=%s",
                    attempt + 1,
                    finish_reason_name,
                )

                if finish_reason_name == "MAX_TOKENS":
                    raise RuntimeError(
                        "Gemini reached its output token limit."
                    )

                if finish_reason_name not in ("STOP", "UNKNOWN"):
                    raise RuntimeError(
                        "Gemini generation did not finish normally: "
                        f"{finish_reason_name}"
                    )

            if not response.text:
                raise RuntimeError(
                    "Gemini returned an empty competitor research response."
                )

            payload = _extract_json(response.text)

            result = GeminiCompetitorAnalysis.model_validate(payload)

            logger.info(
                "Competitor research validated on attempt %s.",
                attempt + 1,
            )

            return result

        except (RuntimeError, ValidationError) as exc:
            logger.warning(
                "Competitor research attempt %s failed: %s",
                attempt + 1,
                str(exc)[:1000],
            )

            if attempt == 0:
                retry_instruction = f"""

IMPORTANT: Your previous response failed validation.

Reason: {str(exc)[:1000]}

Generate the entire competitor analysis again.
Follow the configured JSON response schema exactly.
Include every required field.
Do not return partial JSON.
If output length was the problem, use fewer competitors,
fewer comparison dimensions and shorter descriptions.
Never invent research evidence.
"""
                logger.info("Retrying Gemini competitor research once.")
                continue

            raise RuntimeError(
                "Competitor research could not be completed after "
                "one retry. Please try again."
            ) from exc

    raise RuntimeError("Competitor research could not be completed.")


def analyze_competitors(
    request: CompetitorAnalysisRequest,
) -> CompetitorAnalysis:
    """Search with Tavily, analyze with Gemini and validate the result."""

    settings = get_settings()

    if not settings.gemini_api_key:
        raise RuntimeError("Gemini API key is not configured.")

    if not settings.tavily_api_key:
        raise RuntimeError(
            "Web research is not configured. "
            "Add TAVILY_API_KEY to the backend environment."
        )

    # Tavily allows a maximum query length of 1500 characters.
    # Keep the search query concise while preserving the full project
    # description and features for Gemini's later analysis.
    query = (
        f"Find software competitors and alternatives for {request.project_name[:120]}. "
        f"Description: {request.project_description[:900]}. "
        f"Target users: {(request.target_users or 'not specified')[:150]}. "
        f"Features: {', '.join(request.current_features)[:250]}. "
        f"Region: {(request.region or 'global')[:80]}. "
        "Find direct alternatives, key features, official product pages and pricing."
    ).strip()[:1400]

    # Search once. Gemini retries reuse the same research evidence.
    web_research_context, sources = _search_web(
        query,
        settings.tavily_api_key,
    )

    prompt = _build_prompt(request, web_research_context)

    generated = _generate_analysis(
        prompt,
        settings.gemini_model,
    )

    payload = generated.model_dump()

    # Backend-owned metadata.
    payload["sources"] = sources
    payload["researched_at"] = datetime.now(
        timezone.utc
    ).isoformat()

    # Only expose URLs actually returned by Tavily.
    allowed_urls = {
        source["url"]
        for source in sources
    }

    for competitor in payload.get("competitors", []):
        competitor["source_urls"] = [
            url
            for url in competitor.get("source_urls", [])
            if url in allowed_urls
        ]

        if competitor.get("website") not in allowed_urls:
            competitor["website"] = None

        if competitor.get("pricing_source_url") not in allowed_urls:
            competitor["pricing_source_url"] = None

    try:
        return CompetitorAnalysis.model_validate(payload)

    except ValidationError as exc:
        logger.exception(
            "Final competitor analysis validation failed."
        )

        raise RuntimeError(
            "The final competitor analysis could not be validated."
        ) from exc
