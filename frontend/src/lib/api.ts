
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "");

export interface BackendHealth {
  status: string;
  service: string;
  version: string;
}

export interface Instrument {
  id: string;
  symbol: string;
  name: string;
  asset_class: string;
  quote_currency: string;
  contract_size: number | null;
  is_active: boolean;
}

interface InstrumentsResponse {
  items: Instrument[];
  count: number;
}

function getApiBaseUrl(): string {
  if (!API_BASE_URL) {
    throw new Error("VITE_API_BASE_URL is not configured.");
  }
  return API_BASE_URL;
}

export async function checkBackendHealth(): Promise<BackendHealth> {
  const response = await fetch(`${getApiBaseUrl()}/health`, {
    method: "GET",
    headers: { Accept: "application/json" },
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

export async function getInstruments(): Promise<Instrument[]> {
  const response = await fetch(`${getApiBaseUrl()}/api/v1/instruments`, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Instrument request failed: ${response.status}`);
  }

  const data = (await response.json()) as InstrumentsResponse;
  if (!Array.isArray(data.items)) {
    throw new Error("Invalid instrument response from backend.");
  }
  return data.items;
}
