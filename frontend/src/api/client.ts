import type { ValidationFieldError } from "@/types/project";

const RAW_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ||
  "http://localhost:8000";

export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  code: string;
  details?: ValidationFieldError[];

  constructor(
    message: string,
    status: number,
    code = "API_ERROR",
    details?: ValidationFieldError[],
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface BackendErrorShape {
  detail?: string;
  error?: {
    code?: string;
    message?: string;
    details?: ValidationFieldError[];
  };
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  const headers = new Headers(options.headers);
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      "Unable to reach the BriefReady backend API. Ensure the server is running.",
      0,
      "NETWORK_ERROR",
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const errBody = (parsed ?? {}) as BackendErrorShape;
    const message =
      errBody.error?.message ||
      (typeof errBody.detail === "string" ? errBody.detail : null) ||
      `Request failed with status ${response.status}`;
    const code = errBody.error?.code || `HTTP_${response.status}`;
    const details = Array.isArray(errBody.error?.details)
      ? errBody.error.details
      : undefined;
    throw new ApiError(message, response.status, code, details);
  }

  return parsed as T;
}
