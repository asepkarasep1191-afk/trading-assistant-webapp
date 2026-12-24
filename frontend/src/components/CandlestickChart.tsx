import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { Candle } from "../lib/api";
import { ema, formatDateTime, formatPercent, formatPrice } from "../lib/market";

interface CandlestickChartProps {
  candles: Candle[];
  symbol: string;
  timeframe: string;
  height?: number;
}

const COLORS = {
  bull: "#27c58b",
  bear: "#ef6464",
  grid: "rgba(41, 59, 85, 0.55)",
  axis: "#8194ad",
  emaFast: "#f5bd36",
  emaSlow: "#5b9bf0",
  lastPrice: "#c7d4e6",
  crosshair: "rgba(199, 212, 230, 0.35)",
};

function useContainerWidth(): [RefObject<HTMLDivElement>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => setWidth(element.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, width];
}

function formatAxisTime(value: string, timeframe: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const isIntraday = timeframe === "M5" || timeframe === "M15";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    ...(isIntraday
      ? { hour: "2-digit", minute: "2-digit", hour12: false }
      : { hour: "2-digit", minute: "2-digit", hour12: false }),
  }).format(date);
}

export default function CandlestickChart({
  candles,
  symbol,
  timeframe,
  height = 340,
}: CandlestickChartProps) {
  const [containerRef, width] = useContainerWidth();
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });

  const pad = { top: 16, right: 66, bottom: 28, left: 12 };
  const plotWidth = Math.max(0, width - pad.left - pad.right);
  const plotHeight = Math.max(0, height - pad.top - pad.bottom);

  const layout = useMemo(() => {
    if (candles.length === 0 || plotWidth <= 0 || plotHeight <= 0) return null;
    const highs = candles.map((candle) => candle.high);
    const lows = candles.map((candle) => candle.low);
    const rawMax = Math.max(...highs);
    const rawMin = Math.min(...lows);
    const span = rawMax - rawMin || Math.max(rawMax * 0.001, 0.0001);
    const max = rawMax + span * 0.06;
    const min = rawMin - span * 0.06;
    const slot = plotWidth / candles.length;
    const xOf = (index: number) => pad.left + (index + 0.5) * slot;
    const yOf = (price: number) => pad.top + ((max - price) / (max - min)) * plotHeight;
    const bodyWidth = Math.max(1, Math.min(14, slot * 0.62));
    const closes = candles.map((candle) => candle.close);
    const emaFast = ema(closes, 20);
    const emaSlow = ema(closes, 50);

    const linePath = (series: (number | null)[]) => {
      let path = "";
      let started = false;
      series.forEach((value, index) => {
        if (value === null) return;
        const x = xOf(index).toFixed(2);
        const y = yOf(value).toFixed(2);
        path += `${started ? " L" : "M"} ${x} ${y}`;
        started = true;
      });
      return path;
    };

    const ticks = Array.from({ length: 5 }, (_, index) => {
      const ratio = index / 4;
      return { y: pad.top + ratio * plotHeight, price: max - ratio * (max - min) };
    });

    const xTickCount = Math.min(6, Math.max(2, Math.floor(plotWidth / 110)));
    const xTicks: { index: number; x: number }[] = [];
    for (let i = 0; i < xTickCount; i += 1) {
      const fraction = xTickCount === 1 ? 0.5 : i / (xTickCount - 1);
      const index = Math.round(fraction * (candles.length - 1));
      xTicks.push({ index, x: xOf(index) });
    }

    return {
      min,
      max,
      slot,
      xOf,
      yOf,
      bodyWidth,
      emaFastPath: linePath(emaFast),
      emaSlowPath: linePath(emaSlow),
      ticks,
      xTicks,
    };
  }, [candles, plotWidth, plotHeight, pad.left, pad.top]);

  const hovered = hoverIndex !== null ? candles[hoverIndex] : null;
  const hoveredPrevious =
    hoverIndex !== null && hoverIndex > 0 ? candles[hoverIndex - 1] : null;
  const hoveredChange =
    hovered && hoveredPrevious && hoveredPrevious.close !== 0
      ? ((hovered.close - hoveredPrevious.close) / hoveredPrevious.close) * 100
      : null;

  return (
    <div className="chart-wrap" ref={containerRef} style={{ height }}>
      {layout && width > 0 && (
        <svg
          className="chart-svg"
          width={width}
          height={height}
          role="img"
          aria-label={`${symbol} ${timeframe} candlestick chart`}
          onMouseLeave={() => setHoverIndex(null)}
          onMouseMove={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const x = event.clientX - rect.left;
            const y = event.clientY - rect.top;
            setPointer({ x, y });
            const index = Math.floor((x - pad.left) / layout.slot);
            if (index >= 0 && index < candles.length) setHoverIndex(index);
            else setHoverIndex(null);
          }}
        >
          {layout.ticks.map((tick) => (
            <g key={tick.y}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={tick.y}
                y2={tick.y}
                stroke={COLORS.grid}
                strokeWidth={1}
              />
              <text
                x={width - pad.right + 8}
                y={tick.y + 4}
                fill={COLORS.axis}
                fontSize={11}
              >
                {formatPrice(symbol, tick.price)}
              </text>
            </g>
          ))}

          {layout.xTicks.map((tick, tickIndex) => {
            const isFirst = tickIndex === 0;
            const isLast = tickIndex === layout.xTicks.length - 1;
            const anchor = isFirst ? "start" : isLast ? "end" : "middle";
            const x = isFirst ? pad.left : isLast ? width - pad.right : tick.x;
            return (
              <text
                key={tick.index}
                x={x}
                y={height - 8}
                fill={COLORS.axis}
                fontSize={10}
                textAnchor={anchor}
              >
                {formatAxisTime(candles[tick.index].candle_time, timeframe)}
              </text>
            );
          })}

          {candles.map((candle, index) => {
            const isBull = candle.close >= candle.open;
            const color = isBull ? COLORS.bull : COLORS.bear;
            const x = layout.xOf(index);
            const openY = layout.yOf(candle.open);
            const closeY = layout.yOf(candle.close);
            const bodyTop = Math.min(openY, closeY);
            const bodyHeight = Math.max(1, Math.abs(closeY - openY));
            return (
              <g key={`${candle.candle_time}-${index}`}>
                <line
                  x1={x}
                  x2={x}
                  y1={layout.yOf(candle.high)}
                  y2={layout.yOf(candle.low)}
                  stroke={color}
                  strokeWidth={1}
                />
                <rect
                  x={x - layout.bodyWidth / 2}
                  y={bodyTop}
                  width={layout.bodyWidth}
                  height={bodyHeight}
                  fill={color}
                  opacity={isBull ? 0.9 : 0.95}
                />
              </g>
            );
          })}

          {layout.emaSlowPath && (
            <path d={layout.emaSlowPath} fill="none" stroke={COLORS.emaSlow} strokeWidth={1.4} />
          )}
          {layout.emaFastPath && (
            <path d={layout.emaFastPath} fill="none" stroke={COLORS.emaFast} strokeWidth={1.4} />
          )}

          {(() => {
            const last = candles[candles.length - 1];
            const y = layout.yOf(last.close);
            return (
              <g>
                <line
                  x1={pad.left}
                  x2={width - pad.right}
                  y1={y}
                  y2={y}
                  stroke={COLORS.lastPrice}
                  strokeDasharray="3 4"
                  strokeWidth={1}
                  opacity={0.75}
                />
                <rect
                  x={width - pad.right + 2}
                  y={y - 9}
                  width={pad.right - 4}
                  height={18}
                  rx={4}
                  fill={COLORS.lastPrice}
                />
                <text
                  x={width - pad.right + 8}
                  y={y + 4}
                  fill="#0b1526"
                  fontSize={11}
                  fontWeight={700}
                >
                  {formatPrice(symbol, last.close)}
                </text>
              </g>
            );
          })()}

          {hovered && layout && hoverIndex !== null && (
            <g pointerEvents="none">
              <line
                x1={layout.xOf(hoverIndex)}
                x2={layout.xOf(hoverIndex)}
                y1={pad.top}
                y2={height - pad.bottom}
                stroke={COLORS.crosshair}
                strokeDasharray="4 4"
              />
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={layout.yOf(hovered.close)}
                y2={layout.yOf(hovered.close)}
                stroke={COLORS.crosshair}
                strokeDasharray="4 4"
              />
            </g>
          )}
        </svg>
      )}

      {hovered && (
        <div
          className="chart-tooltip"
          style={{
            left: Math.min(pointer.x + 16, Math.max(8, width - 200)),
            top: Math.max(8, Math.min(pointer.y - 70, height - 150)),
          }}
        >
          <div className="chart-tooltip-time">{formatDateTime(hovered.candle_time)}</div>
          <div className="chart-tooltip-grid">
            <span>Open</span>
            <strong>{formatPrice(symbol, hovered.open)}</strong>
            <span>High</span>
            <strong>{formatPrice(symbol, hovered.high)}</strong>
            <span>Low</span>
            <strong>{formatPrice(symbol, hovered.low)}</strong>
            <span>Close</span>
            <strong>{formatPrice(symbol, hovered.close)}</strong>
            <span>Change</span>
            <strong
              className={
                hoveredChange === null
                  ? "val-muted"
                  : hoveredChange < 0
                    ? "val-bearish"
                    : "val-bullish"
              }
            >
              {formatPercent(hoveredChange)}
            </strong>
          </div>
        </div>
      )}
    </div>
  );
}
