
export type ProjectStatus = "draft" | "intake_complete" | "archived";

export type ProjectStage =
  | "intake"
  | "documents"
  | "extraction"
  | "clarification"
  | "scope"
  | "estimation"
  | "brief";

export type ProjectCategoryHint =
  | "academic"
  | "startup"
  | "small_business"
  | "enterprise";

export type CurrencyCode = "USD" | "EUR" | "GBP" | "INR" | "CAD" | "AUD";

export interface HealthResponse {
  status: "ok" | "degraded";
  app_name: string;
  environment: string;
  database: "connected" | "disconnected";
  database_dialect: string;
  timestamp: string;
}

export type AnalysisClassification = "explicit" | "inferred";
export type AnalysisConfidence = "high" | "medium" | "low";

export interface AnalysisPoint {
  text: string;
  classification: AnalysisClassification;
  evidence: string | null;
  confidence: AnalysisConfidence;
}

export interface DocumentAnalysis {
  executive_summary: string;
  core_problem: AnalysisPoint[];
  objectives: AnalysisPoint[];
  functional_requirements: AnalysisPoint[];
  non_functional_requirements: AnalysisPoint[];
  stakeholders: AnalysisPoint[];
  technical_constraints: AnalysisPoint[];
  assumptions: AnalysisPoint[];
  risks: AnalysisPoint[];
  success_criteria: AnalysisPoint[];
}

export interface ProjectRead {
  id: string;
  title: string;
  client_name: string | null;
  raw_idea: string;
  problem_statement: string | null;
  target_users: string | null;
  objectives: string[];
  constraints: string[];
  budget_min: number | null;
  budget_max: number | null;
  currency: CurrencyCode;
  target_timeline_weeks: number | null;
  category_hint: ProjectCategoryHint | null;
  status: ProjectStatus;
  current_stage: ProjectStage;
  created_at: string;
  updated_at: string;
  intake_completeness: number;
  analysis_data: DocumentAnalysis | null;
}

export interface ProjectCreatePayload {
  title: string;
  client_name?: string | null;
  raw_idea: string;
  problem_statement?: string | null;
  target_users?: string | null;
  objectives?: string[];
  constraints?: string[];
  budget_min?: number | null;
  budget_max?: number | null;
  currency?: CurrencyCode;
  target_timeline_weeks?: number | null;
  category_hint?: ProjectCategoryHint | null;
  status?: ProjectStatus;
  analysis_data?: DocumentAnalysis | null;
}

export type ProjectUpdatePayload = Partial<ProjectCreatePayload> & {
  current_stage?: ProjectStage;
};

export interface ProjectListResponse {
  items: ProjectRead[];
  total: number;
  limit: number;
  offset: number;
}

export interface ValidationFieldError {
  field: string;
  message: string;
  type: string;
}

export type DocumentFileType = "pdf" | "docx" | "text";

export interface DocumentExtractionResponse {
  filename: string;
  file_type: DocumentFileType;
  extracted_text: string;
  character_count: number;
  processing_status: "completed";
}

export interface DocumentAnalysisRequest {
  document_text: string;
}
