
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "");

export interface BackendHealth {
  status: string;
  service: string;
  version: string;
}

export async function checkBackendHealth(): Promise<BackendHealth> {
  if (!API_BASE_URL) {
    throw new Error("VITE_API_BASE_URL is not configured.");
  }

  const response = await fetch(`${API_BASE_URL}/health`, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Backend request failed: ${response.status}`);
  }

  const data = (await response.json()) as BackendHealth;

  if (data.status !== "healthy") {
    throw new Error("Backend health check failed.");
  }

  return data;
}
