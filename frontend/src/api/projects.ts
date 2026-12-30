import { apiRequest } from "@/api/client";
import type {
  HealthResponse,
  ProjectCreatePayload,
  ProjectListResponse,
  ProjectRead,
  ProjectStatus,
  ProjectUpdatePayload,
} from "@/types/project";

const API_V1 = "/api/v1";

export function checkHealth(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>(`${API_V1}/health`);
}

export function listProjects(params?: {
  search?: string;
  status?: ProjectStatus | "";
  limit?: number;
  offset?: number;
}): Promise<ProjectListResponse> {
  const searchParams = new URLSearchParams();
  if (params?.search?.trim()) {
    searchParams.set("search", params.search.trim());
  }
  if (params?.status) {
    searchParams.set("status", params.status);
  }
  if (params?.limit !== undefined) {
    searchParams.set("limit", String(params.limit));
  }
  if (params?.offset !== undefined) {
    searchParams.set("offset", String(params.offset));
  }
  const query = searchParams.toString();
  return apiRequest<ProjectListResponse>(
    `${API_V1}/projects${query ? `?${query}` : ""}`,
  );
}

export function getProject(projectId: string): Promise<ProjectRead> {
  return apiRequest<ProjectRead>(`${API_V1}/projects/${projectId}`);
}

export function createProject(
  payload: ProjectCreatePayload,
): Promise<ProjectRead> {
  return apiRequest<ProjectRead>(`${API_V1}/projects`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateProject(
  projectId: string,
  payload: ProjectUpdatePayload,
): Promise<ProjectRead> {
  return apiRequest<ProjectRead>(`${API_V1}/projects/${projectId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteProject(projectId: string): Promise<void> {
  return apiRequest<void>(`${API_V1}/projects/${projectId}`, {
    method: "DELETE",
  });
}
