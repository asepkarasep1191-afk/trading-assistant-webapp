import {
  TIMEFRAMES,
  type Candle,
  type MarketDataResponse,
  type Timeframe,
} from "./api";
import {
  ema,
  formatPercent,
  summarizeCandles,
  trendLabel,
  type TimeframeSummary,
  type Trend,
} from "./market";

export type FrameStatus = "loading" | "ready" | "empty" | "error";

export interface FrameState {
  status: FrameStatus;
  response: MarketDataResponse | null;
}

export type Frames = Record<Timeframe, FrameState>;
export type Summaries = Record<Timeframe, TimeframeSummary>;

export function pendingFrames(): Frames {
  return {
    M5: { status: "loading", response: null },
    M15: { status: "loading", response: null },
    H1: { status: "loading", response: null },
    H4: { status: "loading", response: null },
  };
}

// Shared read-only placeholder. Never mutate this object; always spread it.
export const LOADING_FRAMES: Frames = pendingFrames();

export function summarizeFrames(frames: Frames): Summaries {
  const result = {} as Summaries;
  TIMEFRAMES.forEach((timeframe) => {
    const frame = frames[timeframe];
    result[timeframe] = summarizeCandles(
      timeframe,
      frame.status,
      frame.response?.items ?? [],
    );
  });
  return result;
}

export function regimeOf(summaries: Summaries): {
  label: string;
  detail: string;
  tone: Trend;
} {
  const h4 = summaries.H4.trend;
  const h1 = summaries.H1.trend;
  if (h4 === "nodata" && h1 === "nodata") {
    return { label: "WAITING", detail: "Requires validated market data", tone: "nodata" };
  }
  if (h4 === "nodata" || h1 === "nodata") {
    const only = h4 === "nodata" ? h1 : h4;
    if (only === "bullish") return { label: "UPTREND", detail: "One timeframe available", tone: "bullish" };
    if (only === "bearish") return { label: "DOWNTREND", detail: "One timeframe available", tone: "bearish" };
    return { label: "RANGE", detail: "One timeframe available", tone: "neutral" };
  }
  if (h4 === "bullish" && h1 === "bullish") {
    return { label: "UPTREND", detail: "H4 and H1 trends align upward", tone: "bullish" };
  }
  if (h4 === "bearish" && h1 === "bearish") {
    return { label: "DOWNTREND", detail: "H4 and H1 trends align downward", tone: "bearish" };
  }
  if (h4 === "neutral" && h1 === "neutral") {
    return { label: "RANGE", detail: "H4 and H1 show no clear trend", tone: "neutral" };
  }
  return { label: "RANGE", detail: "H4 and H1 trends differ", tone: "neutral" };
}

export interface SetupBias {
  label: string;
  detail: string;
  tag: string;
  tone: Trend;
}

export function biasOf(summaries: Summaries): SetupBias {
  const keyFrames: Timeframe[] = ["H4", "H1", "M15"];
  const bullish = keyFrames.filter((tf) => summaries[tf].trend === "bullish").length;
  const bearish = keyFrames.filter((tf) => summaries[tf].trend === "bearish").length;
  const hasData = keyFrames.some((tf) => summaries[tf].trend !== "nodata");

  if (!hasData) {
    return {
      label: "WAIT",
      detail: "Analysis is not available until market data is stored.",
      tag: "AWAITING DATA",
      tone: "nodata",
    };
  }
  if (bullish === 3) {
    return {
      label: "BUY BIAS",
      detail: "H4, H1 and M15 trend filters agree to the upside.",
      tag: "BULLISH ALIGNMENT",
      tone: "bullish",
    };
  }
  if (bearish === 3) {
    return {
      label: "SELL BIAS",
      detail: "H4, H1 and M15 trend filters agree to the downside.",
      tag: "BEARISH ALIGNMENT",
      tone: "bearish",
    };
  }
  return {
    label: "WAIT",
    detail: "Timeframes do not align. Wait for a clearer trend.",
    tag: "MIXED SIGNAL",
    tone: "neutral",
  };
}

export type SetupStatus = "no-data" | "wait" | "watching" | "target" | "invalidated";

export interface SetupResult {
  symbol: string;
  bias: SetupBias;
  status: SetupStatus;
  summaries: Summaries;
  entry: number | null;
  stop: number | null;
  target: number | null;
  currentPrice: number | null;
  rsi: number | null;
  atr: number | null;
  distanceToEntryPct: number | null;
  latestTime: string | null;
}

export function isAlignedSetup(setup: SetupResult): boolean {
  return setup.bias.label === "BUY BIAS" || setup.bias.label === "SELL BIAS";
}

export function isActiveSetup(setup: SetupResult): boolean {
  return isAlignedSetup(setup) && setup.status !== "invalidated" && setup.status !== "no-data";
}

/**
 * Evaluate one instrument with the simplified rule: EMA 20/50 trend on H4,
 * H1 and M15 must agree. Reference levels come from the M15 close and ATR 14.
 */
export function evaluateSetup(symbol: string, frames: Frames): SetupResult {
  const summaries = summarizeFrames(frames);
  const bias = biasOf(summaries);
  const m5 = summaries.M5;
  const m15 = summaries.M15;
  const hasAnyData = TIMEFRAMES.some((tf) => frames[tf].status === "ready");
  const currentPrice = m5.count > 0 ? m5.lastClose : m15.count > 0 ? m15.lastClose : null;
  const latestTime = m5.count > 0 ? m5.latestTime : m15.latestTime;
  const base = {
    symbol,
    bias,
    summaries,
    currentPrice,
    rsi: m15.rsi,
    atr: m15.atr,
    latestTime,
  };

  const aligned = bias.label === "BUY BIAS" || bias.label === "SELL BIAS";
  if (!aligned) {
    return {
      ...base,
      status: hasAnyData ? "wait" : "no-data",
      entry: null,
      stop: null,
      target: null,
      distanceToEntryPct: null,
    };
  }

  if (m15.lastClose === null || m15.atr === null || currentPrice === null) {
    return {
      ...base,
      status: "wait",
      entry: null,
      stop: null,
      target: null,
      distanceToEntryPct: null,
    };
  }

  const isBuy = bias.label === "BUY BIAS";
  const entry = m15.lastClose;
  const risk = m15.atr * 1.5;
  const reward = m15.atr * 2.5;
  const stop = isBuy ? entry - risk : entry + risk;
  const target = isBuy ? entry + reward : entry - reward;

  let status: SetupStatus = "watching";
  if (isBuy) {
    if (currentPrice <= stop) status = "invalidated";
    else if (currentPrice >= target) status = "target";
  } else if (currentPrice >= stop) {
    status = "invalidated";
  } else if (currentPrice <= target) {
    status = "target";
  }

  return {
    ...base,
    status,
    entry,
    stop,
    target,
    distanceToEntryPct:
      entry !== 0 ? ((currentPrice - entry) / entry) * 100 : null,
  };
}

export interface BacktestResult {
  candles: number;
  trades: number;
  wins: number;
  losses: number;
  winRate: number | null;
  netPercent: number | null;
  avgTradePercent: number | null;
  maxDrawdownPercent: number | null;
}

/**
 * Simple EMA 20/50 crossover backtest on stored candles: long on a cross up,
 * short on a cross down, entry and exit at candle close. No fees or slippage.
 */
export function backtestEmaCross(candles: Candle[], fastPeriod = 20, slowPeriod = 50): BacktestResult {
  const closes = candles.map((candle) => candle.close);
  const result: BacktestResult = {
    candles: candles.length,
    trades: 0,
    wins: 0,
    losses: 0,
    winRate: null,
    netPercent: null,
    avgTradePercent: null,
    maxDrawdownPercent: null,
  };
  if (closes.length < slowPeriod + 2) return result;

  const fast = ema(closes, fastPeriod);
  const slow = ema(closes, slowPeriod);
  const tradeReturns: number[] = [];
  let position: 0 | 1 | -1 = 0;
  let entryPrice = 0;

  for (let i = 1; i < closes.length; i += 1) {
    const prevFast = fast[i - 1];
    const prevSlow = slow[i - 1];
    const curFast = fast[i];
    const curSlow = slow[i];
    if (prevFast === null || prevSlow === null || curFast === null || curSlow === null) continue;

    let signal: 0 | 1 | -1 = 0;
    if (prevFast <= prevSlow && curFast > curSlow) signal = 1;
    else if (prevFast >= prevSlow && curFast < curSlow) signal = -1;

    if (signal !== 0) {
      if (position !== 0 && entryPrice > 0) {
        tradeReturns.push(position * (closes[i] / entryPrice - 1) * 100);
      }
      position = signal;
      entryPrice = closes[i];
    }
  }
  if (position !== 0 && entryPrice > 0) {
    tradeReturns.push(position * (closes[closes.length - 1] / entryPrice - 1) * 100);
  }

  if (tradeReturns.length === 0) return result;

  const wins = tradeReturns.filter((value) => value > 0).length;
  let equity = 1;
  let peak = 1;
  let maxDrawdown = 0;
  tradeReturns.forEach((value) => {
    equity *= 1 + value / 100;
    if (equity > peak) peak = equity;
    const drawdown = ((peak - equity) / peak) * 100;
    if (drawdown > maxDrawdown) maxDrawdown = drawdown;
  });

  return {
    candles: candles.length,
    trades: tradeReturns.length,
    wins,
    losses: tradeReturns.length - wins,
    winRate: (wins / tradeReturns.length) * 100,
    netPercent: (equity - 1) * 100,
    avgTradePercent:
      tradeReturns.reduce((acc, value) => acc + value, 0) / tradeReturns.length,
    maxDrawdownPercent: maxDrawdown,
  };
}

export interface InsightItem {
  timeframe: Timeframe;
  text: string;
  tone: Trend;
}

/** Derived notes from stored candles; this is not a news feed. */
export function buildInsights(symbol: string, summaries: Summaries): InsightItem[] {
  const items: InsightItem[] = [];
  (["H4", "H1", "M15"] as Timeframe[]).forEach((timeframe) => {
    const summary = summaries[timeframe];
    if (summary.trend === "nodata") return;
    const parts: string[] = [`${trendLabel(summary.trend)} trend`];
    if (summary.rsi !== null) {
      const zone =
        summary.rsi >= 70 ? "overbought" : summary.rsi <= 30 ? "oversold" : "neutral";
      parts.push(`RSI 14 ${summary.rsi.toFixed(1)} (${zone})`);
    }
    if (summary.changePercent !== null) {
      parts.push(`${formatPercent(summary.changePercent)} vs prior close`);
    }
    items.push({
      timeframe,
      text: `${symbol} ${timeframe}: ${parts.join(" · ")}.`,
      tone: summary.trend,
    });
  });
  return items;
}
