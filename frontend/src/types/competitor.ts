export interface CompetitorAnalysisRequest {
  project_name: string;
  mode: "client" | "personal";
  project_description: string;
  target_users?: string | null;
  current_features: string[];
  region?: string | null;
}
export interface CompetitorSource { title: string; url: string; }
export interface FeatureCoverage {
  competitor_name: string;
  status: "yes" | "partial" | "no" | "unknown";
  evidence: string;
}
export interface FeatureComparison {
  feature: string;
  project_status: "yes" | "partial" | "no" | "unknown";
  competitor_coverage: FeatureCoverage[];
  opportunity: string;
}
export interface CompetitorItem {
  name: string; website: string | null; description: string;
  strengths: string[]; weaknesses_or_gaps: string[];
  notable_features: string[]; source_urls: string[];
  pricing_summary: string; pricing_model: string; pricing_source_url: string | null;
  feature_inspirations: string[]; matches_client: string[];
  client_gaps: string[]; differentiation_opportunities: string[];
}
export interface FeatureRecommendation {
  name: string; priority: "must_have" | "high_impact" | "innovative";
  user_value: string; competitive_gap: string; rationale: string;
  implementation_hint: string;
}
export interface CompetitorAnalysis {
  project_name: string; market_summary: string; competitors: CompetitorItem[];
  comparison_dimensions: string[]; feature_comparisons: FeatureComparison[]; recommendations: FeatureRecommendation[];
  research_limitations: string[]; sources: CompetitorSource[]; researched_at: string;
}