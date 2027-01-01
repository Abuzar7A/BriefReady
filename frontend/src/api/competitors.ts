import { apiRequest } from "@/api/client";
import type { CompetitorAnalysis, CompetitorAnalysisRequest } from "@/types/competitor";

export function analyzeCompetitors(payload: CompetitorAnalysisRequest): Promise<CompetitorAnalysis> {
  return apiRequest<CompetitorAnalysis>("/api/v1/competitors/analyze", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}