export interface CompetitorAnalysisRequest {
  project_name: string;
  mode: "client" | "personal";
  project_description: string;
  target_users?: string | null;
  current_features: string[];
  region?: string | null;
}
export interface CompetitorSource { title: string; url: string; }
export interface CompetitorItem {
  name: string; website: string | null; description: string;
  strengths: string[]; weaknesses_or_gaps: string[];
  notable_features: string[]; source_urls: string[];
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
  comparison_dimensions: string[]; recommendations: FeatureRecommendation[];
  research_limitations: string[]; sources: CompetitorSource[]; researched_at: string;
}