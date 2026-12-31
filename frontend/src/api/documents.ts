
import { apiRequest } from "@/api/client";
import type {
  DocumentAnalysis,
  DocumentAnalysisRequest,
  DocumentExtractionResponse,
} from "@/types/project";

export function extractDocumentText(
  file: File,
): Promise<DocumentExtractionResponse> {
  const formData = new FormData();
  formData.append("file", file);

  return apiRequest<DocumentExtractionResponse>("/api/v1/documents/extract", {
    method: "POST",
    body: formData,
  });
}

export function analyzeDocument(
  documentText: string,
): Promise<DocumentAnalysis> {
  const payload: DocumentAnalysisRequest = {
    document_text: documentText,
  };

  return apiRequest<DocumentAnalysis>("/api/v1/documents/analyze", {
    method: "POST",
    body: JSON.stringify(payload),
    headers: {
      "Content-Type": "application/json",
    },
  });
}
