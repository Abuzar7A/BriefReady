import { apiRequest } from "@/api/client";
import type { DocumentExtractionResponse } from "@/types/project";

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
