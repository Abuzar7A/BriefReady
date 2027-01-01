
"""Custom domain exceptions and centralized FastAPI exception handlers."""

import logging
from typing import Any

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

logger = logging.getLogger(__name__)


class ProjectNotFoundError(Exception):
    """Raised when a requested project record does not exist."""

    def __init__(self, project_id: Any) -> None:
        self.project_id = str(project_id)
        super().__init__(f"Project '{self.project_id}' was not found.")


class DomainValidationError(Exception):
    """Raised when domain business rules reject an input state."""

    def __init__(self, message: str, details: Any = None) -> None:
        self.message = message
        self.details = details
        super().__init__(message)


class DocumentProcessingError(Exception):
    """Raised when uploaded document validation or text extraction fails."""

    def __init__(self, status_code: int, code: str, message: str) -> None:
        self.status_code = status_code
        self.code = code
        self.message = message
        super().__init__(message)


def _error_payload(
    code: str,
    message: str,
    details: Any = None,
) -> dict[str, Any]:
    """Build a consistent JSON error payload."""
    payload: dict[str, Any] = {
        "detail": message,
        "error": {
            "code": code,
            "message": message,
        },
    }

    if details is not None:
        payload["error"]["details"] = details

    return payload


def register_exception_handlers(app: FastAPI) -> None:
    """Attach structured exception handlers to the FastAPI application."""

    @app.exception_handler(ProjectNotFoundError)
    async def handle_project_not_found(
        _request: Request,
        exc: ProjectNotFoundError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_404_NOT_FOUND,
            content=_error_payload("PROJECT_NOT_FOUND", str(exc)),
        )

    @app.exception_handler(DomainValidationError)
    async def handle_domain_validation(
        _request: Request,
        exc: DomainValidationError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content=_error_payload(
                "DOMAIN_VALIDATION_ERROR",
                exc.message,
                exc.details,
            ),
        )

    @app.exception_handler(DocumentProcessingError)
    async def handle_document_processing(
        _request: Request,
        exc: DocumentProcessingError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=_error_payload(exc.code, exc.message),
        )

    @app.exception_handler(RequestValidationError)
    async def handle_request_validation(
        _request: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:
        errors = [
            {
                "field": ".".join(str(part) for part in err.get("loc", [])),
                "message": err.get("msg", "Invalid input"),
                "type": err.get("type", "value_error"),
            }
            for err in exc.errors()
        ]

        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content=_error_payload(
                "VALIDATION_ERROR",
                "Request validation failed. Please review the highlighted fields.",
                errors,
            ),
        )

    @app.exception_handler(HTTPException)
    async def handle_http_exception(
        _request: Request,
        exc: HTTPException,
    ) -> JSONResponse:
        message = (
            exc.detail
            if isinstance(exc.detail, str)
            else "Request failed."
        )
        details = None if isinstance(exc.detail, str) else exc.detail

        return JSONResponse(
            status_code=exc.status_code,
            content=_error_payload(
                f"HTTP_{exc.status_code}",
                message,
                details,
            ),
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(
        _request: Request,
        exc: Exception,
    ) -> JSONResponse:
        logger.exception("Unhandled backend exception: %s", exc)

        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=_error_payload(
                "INTERNAL_SERVER_ERROR",
                "An unexpected internal error occurred. Please try again.",
            ),
        )
