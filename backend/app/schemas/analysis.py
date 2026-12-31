
"""Structured response schemas for AI document analysis."""

from typing import Literal

from pydantic import BaseModel, Field


class AnalysisPoint(BaseModel):
    """A single finding extracted or inferred from a document."""

    text: str = Field(description="The finding in clear, concise language.")
    classification: Literal["explicit", "inferred"] = Field(
        description="Whether the document explicitly states this or AI infers it."
    )
    evidence: str | None = Field(
        default=None,
        description="A supporting quotation from the source document, if available."
    )
    confidence: Literal["high", "medium", "low"] = Field(
        description="Confidence in this finding."
    )


class DocumentAnalysis(BaseModel):
    """Complete structured analysis of a project document."""

    executive_summary: str = Field(
        description="A concise overview of the project document."
    )

    core_problem: list[AnalysisPoint] = Field(default_factory=list)
    objectives: list[AnalysisPoint] = Field(default_factory=list)
    functional_requirements: list[AnalysisPoint] = Field(default_factory=list)
    non_functional_requirements: list[AnalysisPoint] = Field(default_factory=list)
    stakeholders: list[AnalysisPoint] = Field(default_factory=list)
    technical_constraints: list[AnalysisPoint] = Field(default_factory=list)
    assumptions: list[AnalysisPoint] = Field(default_factory=list)
    risks: list[AnalysisPoint] = Field(default_factory=list)
    success_criteria: list[AnalysisPoint] = Field(default_factory=list)

class DocumentAnalysisRequest(BaseModel):
    """Request containing previously extracted document text."""

    document_text: str = Field(
        ...,
        min_length=1,
        max_length=100000,
        description="Text extracted from an uploaded project document.",
    )
