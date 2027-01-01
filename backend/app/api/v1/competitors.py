"""API endpoint for online competitor intelligence."""

import logging

from fastapi import APIRouter, HTTPException
from google.genai import errors as genai_errors

from app.schemas.competitor import CompetitorAnalysis, CompetitorAnalysisRequest
from app.services.competitor_service import analyze_competitors

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/competitors", tags=["competitors"])


@router.post(
    "/analyze",
    response_model=CompetitorAnalysis,
    summary="Research online competitors and recommend differentiating features",
)
def analyze_competitor_landscape(
    request: CompetitorAnalysisRequest,
) -> CompetitorAnalysis:
    """Run grounded competitor research for a project."""
    try:
        return analyze_competitors(request)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except RuntimeError as exc:
        logger.warning("Competitor research unavailable: %s", exc)
        raise HTTPException(
            status_code=503,
            detail=str(exc),
        ) from exc
    except genai_errors.ClientError as exc:
        provider_code = getattr(exc, "code", None)
        if provider_code == 429:
            logger.warning("Gemini quota exhausted during competitor research.")
            raise HTTPException(
                status_code=503,
                detail=(
                    "Competitor research is temporarily unavailable because the "
                    "Gemini API quota has been exhausted. Check your Google AI "
                    "Studio usage and billing, then try again."
                ),
            ) from exc
        logger.warning("Gemini provider request failed: %s", exc)
        raise HTTPException(
            status_code=502,
            detail="The Gemini research provider could not complete this request. Please try again later.",
        ) from exc
    except Exception as exc:
        logger.exception("Competitor research failed")
        raise HTTPException(
            status_code=502,
            detail="Competitor research failed. Please try again.",
        ) from exc
