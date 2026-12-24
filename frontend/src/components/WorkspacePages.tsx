import { TIMEFRAMES, type Instrument, type Timeframe } from "../lib/api";
import {
  LOADING_FRAMES,
  backtestEmaCross,
  evaluateSetup,
  isAlignedSetup,
  type BacktestResult,
  type Frames,
  type SetupResult,
  type SetupStatus,
} from "../lib/analysis";
import { formatDateTime, formatPercent, formatPrice, trendLabel, type Trend } from "../lib/market";

export type ScanData = Record<string, Frames>;

interface WorkspaceProps {
  instruments: Instrument[];
  scan: ScanData;
  onRefresh: () => void;
}

function framesFor(scan: ScanData, symbol: string): Frames {
  return scan[symbol] ?? LOADING_FRAMES;
}

function statusLabel(status: SetupStatus): string {
  if (status === "watching") return "WATCHING";
  if (status === "target") return "TARGET REACHED";
  if (status === "invalidated") return "INVALIDATED";
  if (status === "wait") return "WAIT";
  return "NO DATA";
}

function statusTone(status: SetupStatus): Trend {
  if (status === "target") return "bullish";
  if (status === "invalidated") return "bearish";
  if (status === "no-data") return "nodata";
  return "neutral";
}

function biasTone(label: string): Trend {
  if (label === "BUY BIAS") return "bullish";
  if (label === "SELL BIAS") return "bearish";
  return "nodata";
}

function isScanLoading(scan: ScanData, instruments: Instrument[]): boolean {
  return instruments.some((instrument) =>
    TIMEFRAMES.some((tf) => framesFor(scan, instrument.symbol)[tf].status === "loading"),
  );
}

function hasScanData(results: SetupResult[]): boolean {
  return results.some((result) =>
    TIMEFRAMES.some((tf) => result.summaries[tf].trend !== "nodata"),
  );
}

export function SetupScannerPage({ instruments, scan, onRefresh }: WorkspaceProps) {
  const results = instruments.map((instrument) =>
    evaluateSetup(instrument.symbol, framesFor(scan, instrument.symbol)),
  );
  const anyData = hasScanData(results);
  const loading = isScanLoading(scan, instruments);
  const aligned = results.filter(isAlignedSetup).length;

  return (
    <section className="panel page-placeholder">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">STRATEGY RULE SCANNER</span>
          <h2>Setup Scanner</h2>
        </div>
        <div className="chart-actions">
          <span className="panel-tag">{aligned} ALIGNED</span>
          <button type="button" className="refresh-btn" onClick={onRefresh}>
            Refresh
          </button>
        </div>
      </div>

      {instruments.length === 0 && (
        <div className="empty-state">
          Waiting for instruments…
          <small>The instrument list loads from the backend.</small>
        </div>
      )}

      {instruments.length > 0 && !anyData && loading && (
        <div className="empty-state">Loading stored market data…</div>
      )}

      {instruments.length > 0 && !anyData && !loading && (
        <div className="empty-state">
          No stored candles yet.
          <small>
            The scanner reads stored candles for every active instrument. Run the
            market data sync first.
          </small>
        </div>
      )}

      {anyData && (
        <div className="mi-table-wrap">
          <table className="mi-table scanner-table">
            <thead>
              <tr>
                <th>Instrument</th>
                <th>H4</th>
                <th>H1</th>
                <th>M15</th>
                <th>Bias</th>
                <th>Last Price</th>
                <th>RSI 14 (M15)</th>
                <th>ATR 14 (M15)</th>
                <th>Entry</th>
                <th>Stop</th>
                <th>Target</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {results.map((result) => (
                <tr key={result.symbol}>
                  <td>
                    <strong>{result.symbol}</strong>
                  </td>
                  {(["H4", "H1", "M15"] as Timeframe[]).map((tf) => {
                    const trend = result.summaries[tf].trend;
                    return (
                      <td key={tf}>
                        <span className={`trend-pill trend-${trend}`}>
                          {trendLabel(trend)}
                        </span>
                      </td>
                    );
                  })}
                  <td>
                    <span className={`trend-pill trend-${biasTone(result.bias.label)}`}>
                      {result.bias.label}
                    </span>
                  </td>
                  <td>{formatPrice(result.symbol, result.currentPrice)}</td>
                  <td>{result.rsi !== null ? result.rsi.toFixed(1) : "—"}</td>
                  <td>{formatPrice(result.symbol, result.atr)}</td>
                  <td>{formatPrice(result.symbol, result.entry)}</td>
                  <td>{formatPrice(result.symbol, result.stop)}</td>
                  <td>{formatPrice(result.symbol, result.target)}</td>
                  <td>
                    <span className={`trend-pill trend-${statusTone(result.status)}`}>
                      {statusLabel(result.status)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mi-note">
        Rule: EMA 20/50 trend on H4, H1 and M15 must agree for a BUY BIAS or SELL BIAS.
        Reference levels use the M15 close and ATR 14: stop = 1.5×ATR, target = 2.5×ATR.
        Informational only, not financial advice.
      </p>
    </section>
  );
}

export function SetupMonitorPage({ instruments, scan, onRefresh }: WorkspaceProps) {
  const results = instruments.map((instrument) =>
    evaluateSetup(instrument.symbol, framesFor(scan, instrument.symbol)),
  );
  const alignedSetups = results.filter(isAlignedSetup);
  const anyData = hasScanData(results);
  const loading = isScanLoading(scan, instruments);

  return (
    <section className="panel page-placeholder">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">SETUP TRACKING</span>
          <h2>Setup Monitor</h2>
        </div>
        <div className="chart-actions">
          <span className="panel-tag">{alignedSetups.length} SETUPS</span>
          <button type="button" className="refresh-btn" onClick={onRefresh}>
            Refresh
          </button>
        </div>
      </div>

      {instruments.length === 0 && (
        <div className="empty-state">
          Waiting for instruments…
          <small>The instrument list loads from the backend.</small>
        </div>
      )}

      {instruments.length > 0 && !anyData && loading && (
        <div className="empty-state">Loading stored market data…</div>
      )}

      {instruments.length > 0 && !anyData && !loading && (
        <div className="empty-state">
          No stored candles yet.
          <small>Setups are evaluated from stored candles. Run the market data sync first.</small>
        </div>
      )}

      {instruments.length > 0 && anyData && alignedSetups.length === 0 && (
        <div className="empty-state">
          No aligned setups right now.
          <small>
            A setup appears when the EMA 20/50 trends on H4, H1 and M15 agree. Not a
            trade recommendation.
          </small>
        </div>
      )}

      {alignedSetups.length > 0 && (
        <div className="setup-grid">
          {alignedSetups.map((setup) => (
            <article className="setup-card" key={setup.symbol}>
              <div className="setup-head">
                <div>
                  <strong>{setup.symbol}</strong>
                  <small className={`val-${biasTone(setup.bias.label)}`}>
                    {setup.bias.label}
                  </small>
                </div>
                <span className={`trend-pill trend-${statusTone(setup.status)}`}>
                  {statusLabel(setup.status)}
                </span>
              </div>

              <div className="snapshot-row">
                <span>Current Price</span>
                <strong>{formatPrice(setup.symbol, setup.currentPrice)}</strong>
              </div>
              <div className="snapshot-row">
                <span>Entry (M15 close)</span>
                <strong>{formatPrice(setup.symbol, setup.entry)}</strong>
              </div>
              <div className="snapshot-row">
                <span>Stop Loss</span>
                <strong>{formatPrice(setup.symbol, setup.stop)}</strong>
              </div>
              <div className="snapshot-row">
                <span>Target</span>
                <strong>{formatPrice(setup.symbol, setup.target)}</strong>
              </div>
              <div className="snapshot-row">
                <span>Distance to Entry</span>
                <strong>{formatPercent(setup.distanceToEntryPct)}</strong>
              </div>
              <div className="setup-foot">
                <span>RSI 14 {setup.rsi !== null ? setup.rsi.toFixed(1) : "—"}</span>
                <span>ATR 14 {formatPrice(setup.symbol, setup.atr)}</span>
                <span>{formatDateTime(setup.latestTime)}</span>
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="mi-note">
        Status is derived from the latest stored close against the ATR-based levels.
        This page does not place orders. Not financial advice.
      </p>
    </section>
  );
}

interface PerformanceRow {
  symbol: string;
  timeframe: Timeframe;
  result: BacktestResult;
}

const emptyResult = (candles: number): BacktestResult => ({
  candles,
  trades: 0,
  wins: 0,
  losses: 0,
  winRate: null,
  netPercent: null,
  avgTradePercent: null,
  maxDrawdownPercent: null,
});

export function PerformancePage({ instruments, scan, onRefresh }: WorkspaceProps) {
  const rows: PerformanceRow[] = [];
  instruments.forEach((instrument) => {
    const frames = framesFor(scan, instrument.symbol);
    TIMEFRAMES.forEach((timeframe) => {
      const candles = frames[timeframe].response?.items ?? [];
      if (candles.length === 0) return;
      let result: BacktestResult;
      try {
        result = backtestEmaCross(candles);
      } catch {
        result = emptyResult(candles.length);
      }
      rows.push({ symbol: instrument.symbol, timeframe, result });
    });
  });

  const loading = isScanLoading(scan, instruments);
  const traded = rows.filter((row) => row.result.trades > 0);
  const totalTrades = traded.reduce((acc, row) => acc + row.result.trades, 0);
  const totalWins = traded.reduce((acc, row) => acc + row.result.wins, 0);
  const netValues = traded
    .map((row) => row.result.netPercent)
    .filter((value): value is number => value !== null);
  const best = netValues.length > 0 ? Math.max(...netValues) : null;
  const worst = netValues.length > 0 ? Math.min(...netValues) : null;

  return (
    <section className="panel page-placeholder">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">RULE EVALUATION</span>
          <h2>Performance</h2>
        </div>
        <div className="chart-actions">
          <span className="panel-tag">{rows.length} RUNS</span>
          <button type="button" className="refresh-btn" onClick={onRefresh}>
            Refresh
          </button>
        </div>
      </div>

      {instruments.length === 0 && (
        <div className="empty-state">
          Waiting for instruments…
          <small>The instrument list loads from the backend.</small>
        </div>
      )}

      {instruments.length > 0 && rows.length === 0 && loading && (
        <div className="empty-state">Loading stored market data…</div>
      )}

      {instruments.length > 0 && rows.length === 0 && !loading && (
        <div className="empty-state">
          No stored candles yet.
          <small>Performance is measured on stored candles. Run the market data sync first.</small>
        </div>
      )}

      {rows.length > 0 && (
        <>
          <div className="perf-grid">
            <article className="setup-card">
              <span className="eyebrow">TOTAL TRADES</span>
              <strong>{totalTrades}</strong>
            </article>
            <article className="setup-card">
              <span className="eyebrow">WIN RATE</span>
              <strong>
                {totalTrades > 0 ? `${((totalWins / totalTrades) * 100).toFixed(1)}%` : "—"}
              </strong>
            </article>
            <article className="setup-card">
              <span className="eyebrow">BEST RUN</span>
              <strong className={best !== null && best >= 0 ? "val-bullish" : "val-bearish"}>
                {formatPercent(best)}
              </strong>
            </article>
            <article className="setup-card">
              <span className="eyebrow">WORST RUN</span>
              <strong className={worst !== null && worst >= 0 ? "val-bullish" : "val-bearish"}>
                {formatPercent(worst)}
              </strong>
            </article>
          </div>

          <div className="mi-table-wrap">
            <table className="mi-table">
              <thead>
                <tr>
                  <th>Instrument</th>
                  <th>TF</th>
                  <th>Candles</th>
                  <th>Trades</th>
                  <th>Win Rate</th>
                  <th>Net %</th>
                  <th>Avg Trade</th>
                  <th>Max Drawdown</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const result = row.result;
                  return (
                    <tr key={`${row.symbol}-${row.timeframe}`}>
                      <td>
                        <strong>{row.symbol}</strong>
                      </td>
                      <td>{row.timeframe}</td>
                      <td>{result.candles}</td>
                      <td>{result.trades}</td>
                      <td>
                        {result.winRate !== null
                          ? `${result.winRate.toFixed(1)}% (${result.wins}/${result.trades})`
                          : "—"}
                      </td>
                      <td
                        className={
                          result.netPercent === null
                            ? "val-muted"
                            : result.netPercent >= 0
                              ? "val-bullish"
                              : "val-bearish"
                        }
                      >
                        {formatPercent(result.netPercent)}
                      </td>
                      <td>{formatPercent(result.avgTradePercent)}</td>
                      <td>
                        {result.maxDrawdownPercent !== null
                          ? `${result.maxDrawdownPercent.toFixed(2)}%`
                          : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="mi-note">
        Simple backtest of the EMA 20/50 crossover on stored candles: long on a cross up,
        short on a cross down, entry and exit at candle close. No fees or slippage are
        included. Past results do not predict future results.
      </p>
    </section>
  );
}
