const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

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

export type Timeframe = "M5" | "M15" | "H1" | "H4";

export const TIMEFRAMES: Timeframe[] = ["M5", "M15", "H1", "H4"];

export interface Candle {
  candle_time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  source?: string;
  data_status?: string;
}

export interface MarketDataResponse {
  symbol: string;
  timeframe: Timeframe;
  count: number;
  status: "ready" | "empty";
  latest_candle_time: string | null;
  items: Candle[];
}

function getApiBaseUrl(): string {
  // In development an empty base URL uses the Vite dev proxy (same origin).
  if (!API_BASE_URL && !import.meta.env.DEV) {
    throw new Error("VITE_API_BASE_URL is not configured.");
  }
  return API_BASE_URL;
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Backend request failed: ${response.status}`);
  }

  return (await response.json()) as T;
}

export async function checkBackendHealth(): Promise<BackendHealth> {
  const data = await getJson<BackendHealth>("/health");
  if (data.status !== "healthy") {
    throw new Error("Backend health check failed.");
  }
  return data;
}

export async function getInstruments(): Promise<Instrument[]> {
  const data = await getJson<InstrumentsResponse>("/api/v1/instruments");
  if (!Array.isArray(data.items)) {
    throw new Error("Invalid instrument response from backend.");
  }
  return data.items;
}

export async function getMarketData(
  symbol: string,
  timeframe: Timeframe,
  limit = 200,
): Promise<MarketDataResponse> {
  const query = new URLSearchParams({
    symbol,
    timeframe,
    limit: String(limit),
  });
  const data = await getJson<MarketDataResponse>(`/api/v1/market-data?${query.toString()}`);
  if (!Array.isArray(data.items)) {
    throw new Error("Invalid market data response from backend.");
  }
  return data;
}
