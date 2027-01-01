
"""Schemas for grounded competitor intelligence."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class CompetitorAnalysisRequest(BaseModel):
    """Project context used to discover and compare online competitors."""

    project_name: str = Field(min_length=2, max_length=160)
    mode: Literal["client", "personal"] = "client"
    project_description: str = Field(min_length=20, max_length=12000)
    target_users: str | None = Field(default=None, max_length=2000)
    current_features: list[str] = Field(default_factory=list, max_length=40)
    region: str | None = Field(default=None, max_length=100)


class CompetitorSource(BaseModel):
    """A source returned by Tavily web search."""

    title: str = ""
    url: str


class FeatureCoverage(BaseModel):
    """Evidence-aware coverage for one competitor in a comparison row."""

    competitor_name: str
    status: Literal["yes", "partial", "no", "unknown"] = "unknown"
    evidence: str = ""


class FeatureComparison(BaseModel):
    """One normalized capability compared across the project and competitors."""

    feature: str
    project_status: Literal["yes", "partial", "no", "unknown"] = "unknown"
    competitor_coverage: list[FeatureCoverage] = Field(default_factory=list)
    opportunity: str = ""


class CompetitorItem(BaseModel):
    """One competing application found during online research."""

    name: str
    website: str | None = None
    description: str = ""
    strengths: list[str] = Field(default_factory=list)
    weaknesses_or_gaps: list[str] = Field(default_factory=list)
    notable_features: list[str] = Field(default_factory=list)
    source_urls: list[str] = Field(default_factory=list)
    pricing_summary: str = "Not publicly verified"
    pricing_model: str = "Unknown"
    pricing_source_url: str | None = None
    feature_inspirations: list[str] = Field(default_factory=list)
    matches_client: list[str] = Field(default_factory=list)
    client_gaps: list[str] = Field(default_factory=list)
    differentiation_opportunities: list[str] = Field(default_factory=list)


class FeatureRecommendation(BaseModel):
    """A differentiating feature recommendation."""

    name: str
    priority: Literal["must_have", "high_impact", "innovative"]
    user_value: str
    competitive_gap: str
    rationale: str
    implementation_hint: str


class CompetitorAnalysis(BaseModel):
    """Grounded competitor comparison and product recommendations."""

    project_name: str
    market_summary: str = ""
    competitors: list[CompetitorItem] = Field(default_factory=list)
    comparison_dimensions: list[str] = Field(default_factory=list)
    feature_comparisons: list[FeatureComparison] = Field(default_factory=list)
    recommendations: list[FeatureRecommendation] = Field(default_factory=list)
    research_limitations: list[str] = Field(default_factory=list)
    sources: list[CompetitorSource] = Field(default_factory=list)
    researched_at: datetime

    @field_validator("competitors", "comparison_dimensions",
                     "feature_comparisons", "recommendations",
                     "research_limitations", "sources", mode="before")
    @classmethod
    def normalize_missing_lists(cls, value):
        return [] if value is None else value
