import type { Candle, Timeframe } from "./api";

export type Trend = "bullish" | "bearish" | "neutral" | "nodata";

export interface TimeframeSummary {
  timeframe: Timeframe;
  status: "loading" | "ready" | "empty" | "error";
  count: number;
  lastClose: number | null;
  previousClose: number | null;
  changePercent: number | null;
  trend: Trend;
  emaFast: number | null;
  emaSlow: number | null;
  rsi: number | null;
  atr: number | null;
  latestTime: string | null;
}

export function sma(values: number[], period: number): (number | null)[] {
  const result: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    result.push(i >= period - 1 ? sum / period : null);
  }
  return result;
}

export function ema(values: number[], period: number): (number | null)[] {
  const result: (number | null)[] = new Array(values.length).fill(null);
  if (values.length < period) return result;
  const k = 2 / (period + 1);
  let prev = values.slice(0, period).reduce((acc, value) => acc + value, 0) / period;
  result[period - 1] = prev;
  for (let i = period; i < values.length; i += 1) {
    prev = values[i] * k + prev * (1 - k);
    result[i] = prev;
  }
  return result;
}

export function rsi(closes: number[], period = 14): number | null {
  if (closes.length < period + 1) return null;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i += 1) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  for (let i = period + 1; i < closes.length; i += 1) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

export function atr(candles: Candle[], period = 14): number | null {
  if (candles.length < period + 1) return null;
  const trueRanges: number[] = [];
  for (let i = 1; i < candles.length; i += 1) {
    const current = candles[i];
    const previous = candles[i - 1];
    trueRanges.push(
      Math.max(
        current.high - current.low,
        Math.abs(current.high - previous.close),
        Math.abs(current.low - previous.close),
      ),
    );
  }
  let value = trueRanges.slice(0, period).reduce((acc, item) => acc + item, 0) / period;
  for (let i = period; i < trueRanges.length; i += 1) {
    value = (value * (period - 1) + trueRanges[i]) / period;
  }
  return value;
}

export function trendOf(closes: number[]): { trend: Trend; fast: number | null; slow: number | null } {
  const fastSeries = ema(closes, 20);
  const slowSeries = ema(closes, 50);
  const fast = fastSeries[fastSeries.length - 1] ?? null;
  const slow = slowSeries[slowSeries.length - 1] ?? null;
  if (fast !== null && slow !== null) {
    if (fast > slow) return { trend: "bullish", fast, slow };
    if (fast < slow) return { trend: "bearish", fast, slow };
    return { trend: "neutral", fast, slow };
  }
  if (fast !== null) {
    const lastClose = closes[closes.length - 1];
    if (lastClose > fast) return { trend: "bullish", fast, slow };
    if (lastClose < fast) return { trend: "bearish", fast, slow };
    return { trend: "neutral", fast, slow };
  }
  if (closes.length >= 2) {
    const lastClose = closes[closes.length - 1];
    const prevClose = closes[closes.length - 2];
    if (lastClose > prevClose) return { trend: "bullish", fast, slow };
    if (lastClose < prevClose) return { trend: "bearish", fast, slow };
  }
  return { trend: "neutral", fast, slow };
}

export function summarizeCandles(
  timeframe: Timeframe,
  status: TimeframeSummary["status"],
  candles: Candle[],
): TimeframeSummary {
  const base: TimeframeSummary = {
    timeframe,
    status,
    count: candles.length,
    lastClose: null,
    previousClose: null,
    changePercent: null,
    trend: "nodata",
    emaFast: null,
    emaSlow: null,
    rsi: null,
    atr: null,
    latestTime: null,
  };
  if (candles.length === 0) return base;

  const closes = candles.map((candle) => candle.close);
  const lastClose = closes[closes.length - 1];
  const previousClose = closes.length > 1 ? closes[closes.length - 2] : null;
  const { trend, fast, slow } = trendOf(closes);

  return {
    ...base,
    lastClose,
    previousClose,
    changePercent:
      previousClose !== null && previousClose !== 0
        ? ((lastClose - previousClose) / previousClose) * 100
        : null,
    trend,
    emaFast: fast,
    emaSlow: slow,
    rsi: rsi(closes),
    atr: atr(candles),
    latestTime: candles[candles.length - 1].candle_time,
  };
}

export function formatPrice(symbol: string, value: number | null): string {
  if (value === null) return "—";
  const upper = symbol.toUpperCase();
  let digits = 2;
  if (upper.includes("JPY")) digits = 3;
  else if (value > 0 && value < 10) digits = 4;
  else if (value > 0 && value < 100) digits = 3;
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatPercent(value: number | null): string {
  if (value === null) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date) + " WIB";
}

export function trendLabel(trend: Trend): string {
  if (trend === "bullish") return "Bullish";
  if (trend === "bearish") return "Bearish";
  if (trend === "neutral") return "Neutral";
  return "No data";
}
