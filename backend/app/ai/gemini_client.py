
"""Gemini API client initialization."""

from google import genai

from app.core.config import get_settings


def get_gemini_client() -> genai.Client:
    """Create a Gemini client using server-side credentials."""

    settings = get_settings()

    if not settings.gemini_api_key:
        raise RuntimeError(
            "GEMINI_API_KEY is missing. Configure it in backend/.env."
        )

    return genai.Client(api_key=settings.gemini_api_key)
