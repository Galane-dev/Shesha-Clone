import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IConfigurableFormComponent } from '@/providers/form/models';

type StreamState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected' | 'error';
type CrosshairState = { x: number; y: number; displayIndex: number };

interface ICandle {
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface IForexChartProps extends IConfigurableFormComponent {
  symbol?: string;
  customWsUrl?: string;
  streamBaseUrl?: string;
  streamName?: string;
  intervalSeconds?: number;
  maxCandles?: number;
  chartHeight?: number;
  showGrid?: boolean;
  showStatus?: boolean;
  showLastPrice?: boolean;
  upColor?: string;
  downColor?: string;
  wickColor?: string;
  gridColor?: string;
  textColor?: string;
  backgroundColor?: string;
  onLastPriceChange?: (price: number) => void;
}

const DEFAULT_SYMBOL = 'BTCUSDT';
const DEFAULT_STREAM_BASE_URL = 'wss://stream.binance.com:9443/ws';
const DEFAULT_INTERVAL_SECONDS = 60;
const DEFAULT_MAX_CANDLES = 120;
const DEFAULT_HEIGHT = 360;
const MIN_VISIBLE_CANDLES = 20;
const DEFAULT_VISIBLE_CANDLES = 80;

const toBinanceInterval = (seconds: number): string | null => {
  const normalized = Math.max(1, Math.round(seconds));
  const map: Record<number, string> = {
    60: '1m',
    180: '3m',
    300: '5m',
    900: '15m',
    1800: '30m',
    3600: '1h',
    7200: '2h',
    14400: '4h',
    21600: '6h',
    28800: '8h',
    43200: '12h',
    86400: '1d',
  };

  return map[normalized] ?? null;
};

const clamp = (value: number, min: number, max: number): number => {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
};

const parseTradePayload = (payload: unknown): { price: number; timestamp: number; quantity: number } | null => {
  if (!payload || typeof payload !== 'object') return null;
  const data = payload as Record<string, unknown>;
  const rawPrice = data.p ?? data.c;
  const rawTimestamp = data.T ?? data.E;
  const rawQuantity = data.q ?? data.v;

  if (typeof rawPrice !== 'string' && typeof rawPrice !== 'number') return null;

  const price = Number(rawPrice);
  const timestamp = Number(rawTimestamp ?? Date.now());
  const quantity = Number(rawQuantity ?? 0);

  if (!Number.isFinite(price) || !Number.isFinite(timestamp)) return null;
  return {
    price,
    timestamp,
    quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 0,
  };
};

const upsertCandle = (
  candles: ICandle[],
  price: number,
  quantity: number,
  timestamp: number,
  timeframeMs: number,
  maxCandles: number,
): ICandle[] => {
  const openTime = Math.floor(timestamp / timeframeMs) * timeframeMs;
  const next = [...candles];
  const last = next[next.length - 1];

  if (last && last.openTime === openTime) {
    last.high = Math.max(last.high, price);
    last.low = Math.min(last.low, price);
    last.close = price;
    last.volume += quantity;
  } else {
    next.push({
      openTime,
      open: price,
      high: price,
      low: price,
      close: price,
      volume: quantity,
    });
  }

  if (next.length > maxCandles) {
    return next.slice(next.length - maxCandles);
  }

  return next;
};

const parseKlineHistory = (payload: unknown): ICandle[] => {
  if (!Array.isArray(payload)) return [];

  return payload
    .map((entry) => {
      if (!Array.isArray(entry) || entry.length < 6) return null;

      const openTime = Number(entry[0]);
      const open = Number(entry[1]);
      const high = Number(entry[2]);
      const low = Number(entry[3]);
      const close = Number(entry[4]);
      const volume = Number(entry[5]);

      if (![openTime, open, high, low, close].every(Number.isFinite)) {
        return null;
      }

      return {
        openTime,
        open,
        high,
        low,
        close,
        volume: Number.isFinite(volume) && volume > 0 ? volume : 0,
      } satisfies ICandle;
    })
    .filter((item): item is ICandle => item !== null)
    .sort((a, b) => a.openTime - b.openTime);
};

const priceFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const timeFormatter = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

const axisTimeFormatter = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
});

const statusColorMap: Record<StreamState, string> = {
  connecting: '#faad14',
  connected: '#52c41a',
  reconnecting: '#fa8c16',
  disconnected: '#8c8c8c',
  error: '#ff4d4f',
};

const statusLabelMap: Record<StreamState, string> = {
  connecting: 'Connecting',
  connected: 'Connected',
  reconnecting: 'Reconnecting',
  disconnected: 'Disconnected',
  error: 'Error',
};

const ForexChart: React.FC<IForexChartProps> = ({
  symbol = DEFAULT_SYMBOL,
  customWsUrl,
  streamBaseUrl = DEFAULT_STREAM_BASE_URL,
  streamName,
  intervalSeconds = DEFAULT_INTERVAL_SECONDS,
  maxCandles = DEFAULT_MAX_CANDLES,
  chartHeight = DEFAULT_HEIGHT,
  showGrid = true,
  showStatus = true,
  showLastPrice = true,
  upColor = '#22ab94',
  downColor = '#f23645',
  wickColor = '#475569',
  gridColor = 'rgba(148, 163, 184, 0.35)',
  textColor = '#0f172a',
  backgroundColor = '#ffffff',
  hidden,
  onLastPriceChange,
}) => {
  const normalizedSymbol = useMemo(() => (symbol || DEFAULT_SYMBOL).trim().toUpperCase(), [symbol]);
  const normalizedCustomWsUrl = useMemo(
    () => (customWsUrl?.trim() ? customWsUrl.trim().replace(/\{symbol\}/gi, normalizedSymbol.toLowerCase()) : ''),
    [customWsUrl, normalizedSymbol],
  );
  const normalizedStreamBaseUrl = useMemo(() => (streamBaseUrl || DEFAULT_STREAM_BASE_URL).replace(/\/+$/, ''), [streamBaseUrl]);
  const normalizedStreamName = useMemo(
    () => (
      streamName?.trim()
        ? streamName.trim().replace(/\{symbol\}/gi, normalizedSymbol.toLowerCase())
        : `${normalizedSymbol.toLowerCase()}@trade`
    ),
    [normalizedSymbol, streamName],
  );
  const wsUrl = useMemo(
    () => (normalizedCustomWsUrl ? normalizedCustomWsUrl : `${normalizedStreamBaseUrl}/${normalizedStreamName}`),
    [normalizedCustomWsUrl, normalizedStreamBaseUrl, normalizedStreamName],
  );
  const streamLabel = useMemo(
    () => (normalizedCustomWsUrl ? normalizedCustomWsUrl : normalizedStreamName),
    [normalizedCustomWsUrl, normalizedStreamName],
  );

  const timeframeMs = useMemo(() => clamp(Math.round(intervalSeconds), 1, 3600) * 1000, [intervalSeconds]);
  const candleLimit = useMemo(() => clamp(Math.round(maxCandles), 20, 500), [maxCandles]);
  const resolvedHeight = useMemo(() => clamp(Math.round(chartHeight), 220, 700), [chartHeight]);

  const [candles, setCandles] = useState<ICandle[]>([]);
  const [streamState, setStreamState] = useState<StreamState>('connecting');
  const [lastTickAt, setLastTickAt] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [visibleWindow, setVisibleWindow] = useState(() => Math.min(DEFAULT_VISIBLE_CANDLES, candleLimit));
  const [historyOffset, setHistoryOffset] = useState(0);
  const [crosshair, setCrosshair] = useState<CrosshairState | null>(null);

  const socketRef = useRef<WebSocket | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptRef = useRef(0);
  const disposedRef = useRef(false);
  const onLastPriceChangeRef = useRef<typeof onLastPriceChange>(undefined);
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartOffsetRef = useRef(0);

  useEffect(() => {
    onLastPriceChangeRef.current = onLastPriceChange;
  }, [onLastPriceChange]);

  useEffect(() => {
    setCandles([]);
    setLastTickAt(null);
    setErrorMessage(null);
    setCrosshair(null);
    setHistoryOffset(0);
    setVisibleWindow(Math.min(DEFAULT_VISIBLE_CANDLES, candleLimit));
  }, [normalizedSymbol, timeframeMs]);

  useEffect(() => {
    setVisibleWindow((current) => clamp(current, MIN_VISIBLE_CANDLES, candleLimit));
  }, [candleLimit]);

  useEffect(() => {
    const interval = toBinanceInterval(timeframeMs / 1000);
    const usingBinanceWs = normalizedStreamBaseUrl.toLowerCase().includes('binance.com');
    if (!interval || typeof fetch === 'undefined' || !usingBinanceWs || normalizedCustomWsUrl) {
      return () => undefined;
    }

    const controller = new AbortController();
    const limit = clamp(candleLimit, 20, 500);

    const loadHistory = async (): Promise<void> => {
      try {
        const url = `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(normalizedSymbol)}&interval=${encodeURIComponent(interval)}&limit=${limit}`;
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) return;

        const raw = await response.json();
        const history = parseKlineHistory(raw);
        if (history.length === 0) return;

        setCandles((current) => {
          if (current.length > 0) {
            return current;
          }

          return history.slice(-candleLimit);
        });

        setLastTickAt((current) => current ?? history[history.length - 1].openTime + timeframeMs);
      } catch {
        // History bootstrap is best-effort; stream continues even when this fails.
      }
    };

    void loadHistory();

    return () => {
      controller.abort();
    };
  }, [candleLimit, normalizedCustomWsUrl, normalizedStreamBaseUrl, normalizedSymbol, timeframeMs]);

  useEffect(() => {
    disposedRef.current = false;

    if (typeof globalThis === 'undefined' || !('WebSocket' in globalThis)) {
      setStreamState('error');
      setErrorMessage('WebSocket is not available in this browser environment.');
      return () => undefined;
    }

    const clearReconnectTimer = (): void => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };

    const closeSocket = (): void => {
      if (socketRef.current) {
        socketRef.current.close();
        socketRef.current = null;
      }
    };

    const connect = (): void => {
      if (disposedRef.current) return;

      setStreamState(reconnectAttemptRef.current > 0 ? 'reconnecting' : 'connecting');
      clearReconnectTimer();
      closeSocket();

      const socket = new WebSocket(wsUrl);
      socketRef.current = socket;

      socket.onopen = () => {
        reconnectAttemptRef.current = 0;
        setErrorMessage(null);
        setStreamState('connected');
      };

      socket.onmessage = (event: MessageEvent<string>) => {
        let payload: unknown = null;
        try {
          payload = JSON.parse(event.data);
        } catch {
          return;
        }

        const parsed = parseTradePayload(payload);
        if (!parsed) return;

        setLastTickAt(parsed.timestamp);
        setCandles((previous) => upsertCandle(previous, parsed.price, parsed.quantity, parsed.timestamp, timeframeMs, candleLimit));

        if (onLastPriceChangeRef.current) {
          onLastPriceChangeRef.current(parsed.price);
        }
      };

      socket.onerror = () => {
        setStreamState('error');
        setErrorMessage('Live stream encountered an error. Fintex will retry automatically.');
      };

      socket.onclose = () => {
        if (disposedRef.current) return;
        setStreamState('disconnected');
        reconnectAttemptRef.current += 1;
        const delayMs = Math.min(30000, 1000 * (2 ** reconnectAttemptRef.current));
        reconnectTimerRef.current = setTimeout(() => {
          connect();
        }, delayMs);
      };
    };

    connect();

    return () => {
      disposedRef.current = true;
      clearReconnectTimer();
      closeSocket();
    };
  }, [candleLimit, timeframeMs, wsUrl]);

  const lastCandle = candles[candles.length - 1];
  const lastPrice = lastCandle?.close ?? null;
  const visibleCount = clamp(visibleWindow, MIN_VISIBLE_CANDLES, candleLimit);
  const maxHistoryOffset = Math.max(0, candles.length - visibleCount);
  const safeHistoryOffset = clamp(historyOffset, 0, maxHistoryOffset);
  const viewEnd = Math.max(0, candles.length - safeHistoryOffset);
  const viewStart = Math.max(0, viewEnd - visibleCount);
  const displayedCandles = candles.slice(viewStart, viewEnd);

  useEffect(() => {
    setHistoryOffset((current) => clamp(current, 0, Math.max(0, candles.length - visibleCount)));
  }, [candles.length, visibleCount]);

  useEffect(() => {
    const handleGlobalMouseUp = (): void => {
      isDraggingRef.current = false;
    };

    window.addEventListener('mouseup', handleGlobalMouseUp);
    return () => {
      window.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, []);

  const chartGeometry = useMemo(() => {
    if (displayedCandles.length === 0) {
      return null;
    }

    const viewWidth = 1000;
    const topPadding = 14;
    const bottomPadding = 26;
    const leftPadding = 14;
    const rightPadding = 110;
    const volumeGap = 10;
    const volumeHeight = Math.max(42, Math.round(resolvedHeight * 0.18));
    const pricePlotTop = topPadding;
    const pricePlotHeight = resolvedHeight - topPadding - bottomPadding - volumeGap - volumeHeight;
    const volumeTop = pricePlotTop + pricePlotHeight + volumeGap;
    const plotWidth = viewWidth - leftPadding - rightPadding;
    const slotWidth = plotWidth / Math.max(displayedCandles.length, 1);
    const candleBodyWidth = clamp(slotWidth * 0.68, 2.5, 10);

    const lows = displayedCandles.map((item) => item.low);
    const highs = displayedCandles.map((item) => item.high);
    const minPriceRaw = Math.min(...lows);
    const maxPriceRaw = Math.max(...highs);
    const spread = maxPriceRaw - minPriceRaw;
    const pad = spread <= 0
      ? Math.max(maxPriceRaw * 0.0015, 1)
      : Math.max(spread * 0.2, maxPriceRaw * 0.0009);
    const minPrice = minPriceRaw - pad;
    const maxPrice = maxPriceRaw + pad;

    const toY = (price: number): number => {
      if (maxPrice === minPrice) {
        return pricePlotTop + pricePlotHeight / 2;
      }
      const ratio = (price - minPrice) / (maxPrice - minPrice);
      return pricePlotTop + (1 - ratio) * pricePlotHeight;
    };

    const maxVolume = Math.max(...displayedCandles.map((item) => item.volume), 1);

    return {
      viewWidth,
      topPadding,
      bottomPadding,
      leftPadding,
      rightPadding,
      pricePlotTop,
      pricePlotHeight,
      volumeTop,
      volumeHeight,
      plotWidth,
      slotWidth,
      candleBodyWidth,
      minPrice,
      maxPrice,
      maxVolume,
      toY,
    };
  }, [displayedCandles, resolvedHeight]);

  const getPointInViewBox = (clientX: number, clientY: number): { x: number; y: number } | null => {
    if (!svgRef.current || !chartGeometry) return null;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const x = ((clientX - rect.left) / rect.width) * chartGeometry.viewWidth;
    const y = ((clientY - rect.top) / rect.height) * resolvedHeight;
    return { x, y };
  };

  const handleMouseDown = (event: React.MouseEvent<SVGSVGElement>): void => {
    if (!chartGeometry) return;
    const point = getPointInViewBox(event.clientX, event.clientY);
    if (!point) return;

    isDraggingRef.current = true;
    dragStartXRef.current = point.x;
    dragStartOffsetRef.current = safeHistoryOffset;
    setCrosshair(null);
  };

  const handleMouseUp = (): void => {
    isDraggingRef.current = false;
  };

  const handleMouseLeave = (): void => {
    isDraggingRef.current = false;
    setCrosshair(null);
  };

  const handleMouseMove = (event: React.MouseEvent<SVGSVGElement>): void => {
    if (!chartGeometry || displayedCandles.length === 0) return;
    const point = getPointInViewBox(event.clientX, event.clientY);
    if (!point) return;

    if (isDraggingRef.current) {
      const deltaX = point.x - dragStartXRef.current;
      const shiftCandles = Math.round(deltaX / Math.max(chartGeometry.slotWidth, 1));
      setHistoryOffset(clamp(dragStartOffsetRef.current - shiftCandles, 0, maxHistoryOffset));
      setCrosshair(null);
      return;
    }

    const localX = clamp(point.x - chartGeometry.leftPadding, 0, chartGeometry.plotWidth);
    const displayIndex = clamp(
      Math.floor(localX / Math.max(chartGeometry.slotWidth, 1)),
      0,
      displayedCandles.length - 1,
    );

    setCrosshair({
      x: chartGeometry.leftPadding + chartGeometry.slotWidth * displayIndex + chartGeometry.slotWidth / 2,
      y: clamp(point.y, chartGeometry.pricePlotTop, chartGeometry.pricePlotTop + chartGeometry.pricePlotHeight),
      displayIndex,
    });
  };

  const handleWheel = (event: React.WheelEvent<HTMLElement>): void => {
    if (!chartGeometry || candles.length === 0) return;
    event.preventDefault();
    event.stopPropagation();

    const dominantDelta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const modeFactor = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 320 : 1;
    const delta = dominantDelta * modeFactor;
    const direction = delta >= 0 ? 1 : -1;
    const units = Math.max(1, Math.round(Math.abs(delta) / 45));

    if (event.ctrlKey || event.metaKey || event.shiftKey) {
      setVisibleWindow((current) => clamp(current + direction * units * 4, MIN_VISIBLE_CANDLES, candleLimit));
      return;
    }

    const availableHistory = Math.max(0, candles.length - visibleCount);
    if (availableHistory === 0 && candles.length > MIN_VISIBLE_CANDLES) {
      setVisibleWindow((current) => clamp(current - units * 5, MIN_VISIBLE_CANDLES, candleLimit));
      return;
    }

    setHistoryOffset((current) => clamp(current + direction * units * 2, 0, Math.max(0, candles.length - visibleCount)));
  };

  const selectedCandle = crosshair ? displayedCandles[crosshair.displayIndex] : null;
  const statsCandle = selectedCandle ?? lastCandle;
  const crosshairPrice = crosshair && chartGeometry
    ? chartGeometry.maxPrice - ((crosshair.y - chartGeometry.pricePlotTop) / chartGeometry.pricePlotHeight) * (chartGeometry.maxPrice - chartGeometry.minPrice)
    : null;

  if (hidden) {
    return null;
  }

  return (
    <div
      style={{
        width: '100%',
        minHeight: resolvedHeight + 70,
        padding: 12,
        borderRadius: 8,
        background: backgroundColor,
        border: '1px solid rgba(15, 23, 42, 0.12)',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <div style={{ color: textColor, fontWeight: 600, fontSize: 14 }}>
          {normalizedSymbol} live stream
        </div>

        {showStatus && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: textColor, fontSize: 12 }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: statusColorMap[streamState],
                display: 'inline-block',
              }}
            />
            <span>{statusLabelMap[streamState]}</span>
            {safeHistoryOffset > 0 && (
              <button
                type="button"
                onClick={() => setHistoryOffset(0)}
                style={{
                  border: '1px solid rgba(15, 23, 42, 0.18)',
                  background: '#ffffff',
                  color: textColor,
                  borderRadius: 6,
                  fontSize: 11,
                  padding: '2px 8px',
                  cursor: 'pointer',
                }}
              >
                Live
              </button>
            )}
          </div>
        )}
      </div>

      {statsCandle && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            color: textColor,
            fontSize: 11,
            marginBottom: 8,
            opacity: 0.9,
            flexWrap: 'wrap',
          }}
        >
          <span>O {priceFormatter.format(statsCandle.open)}</span>
          <span>H {priceFormatter.format(statsCandle.high)}</span>
          <span>L {priceFormatter.format(statsCandle.low)}</span>
          <span>C {priceFormatter.format(statsCandle.close)}</span>
          <span>Vol {priceFormatter.format(statsCandle.volume)}</span>
          {selectedCandle && (
            <span>
              At {axisTimeFormatter.format(new Date(selectedCandle.openTime))}
            </span>
          )}
        </div>
      )}

      <div style={{ position: 'relative' }} onWheelCapture={handleWheel}>
        {chartGeometry && displayedCandles.length > 0 ? (
          <svg
            ref={svgRef}
            width="100%"
            height={resolvedHeight}
            viewBox={`0 0 ${chartGeometry.viewWidth} ${resolvedHeight}`}
            preserveAspectRatio="none"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
            style={{ cursor: isDraggingRef.current ? 'grabbing' : 'crosshair' }}
          >
            <rect
              x={chartGeometry.leftPadding}
              y={chartGeometry.pricePlotTop}
              width={chartGeometry.plotWidth}
              height={chartGeometry.pricePlotHeight}
              fill="rgba(248, 250, 252, 0.65)"
            />
            <rect
              x={chartGeometry.leftPadding}
              y={chartGeometry.volumeTop}
              width={chartGeometry.plotWidth}
              height={chartGeometry.volumeHeight}
              fill="rgba(248, 250, 252, 0.45)"
            />

            {showGrid && Array.from({ length: 5 }).map((_, index) => {
              const y = chartGeometry.pricePlotTop + (chartGeometry.pricePlotHeight / 4) * index;
              const ratio = 1 - index / 4;
              const labelValue = chartGeometry.minPrice + (chartGeometry.maxPrice - chartGeometry.minPrice) * ratio;

              return (
                <g key={`grid-${index}`}>
                  <line
                    x1={chartGeometry.leftPadding}
                    y1={y}
                    x2={chartGeometry.leftPadding + chartGeometry.plotWidth}
                    y2={y}
                    stroke={gridColor}
                    strokeWidth={1}
                  />
                  <text
                    x={chartGeometry.leftPadding + chartGeometry.plotWidth + 10}
                    y={y + 4}
                    fill={textColor}
                    fontSize={10}
                  >
                    {priceFormatter.format(labelValue)}
                  </text>
                </g>
              );
            })}

            {showGrid && Array.from({ length: 6 }).map((_, index) => {
              const x = chartGeometry.leftPadding + (chartGeometry.plotWidth / 5) * index;

              return (
                <line
                  key={`v-grid-${index}`}
                  x1={x}
                  y1={chartGeometry.pricePlotTop}
                  x2={x}
                  y2={chartGeometry.volumeTop + chartGeometry.volumeHeight}
                  stroke={gridColor}
                  strokeWidth={1}
                />
              );
            })}

            {displayedCandles.map((candle, index) => {
              const centerX = chartGeometry.leftPadding + chartGeometry.slotWidth * index + chartGeometry.slotWidth / 2;
              const isUp = candle.close >= candle.open;
              const candleColor = isUp ? upColor : downColor;
              const volumeRatio = candle.volume / chartGeometry.maxVolume;
              const volumeHeight = Math.max(1, chartGeometry.volumeHeight * volumeRatio);
              const volumeY = chartGeometry.volumeTop + chartGeometry.volumeHeight - volumeHeight;

              return (
                <rect
                  key={`vol-${candle.openTime}`}
                  x={centerX - chartGeometry.candleBodyWidth / 2}
                  y={volumeY}
                  width={chartGeometry.candleBodyWidth}
                  height={volumeHeight}
                  fill={candleColor}
                  fillOpacity={0.28}
                  rx={1}
                />
              );
            })}

            {displayedCandles.map((candle, index) => {
              const centerX = chartGeometry.leftPadding + chartGeometry.slotWidth * index + chartGeometry.slotWidth / 2;
              const openY = chartGeometry.toY(candle.open);
              const closeY = chartGeometry.toY(candle.close);
              const highY = chartGeometry.toY(candle.high);
              const lowY = chartGeometry.toY(candle.low);
              const isUp = candle.close >= candle.open;
              const candleColor = isUp ? upColor : downColor;
              const bodyY = Math.min(openY, closeY);
              const bodyHeight = Math.max(1, Math.abs(openY - closeY));

              return (
                <g key={candle.openTime}>
                  <line
                    x1={centerX}
                    y1={highY}
                    x2={centerX}
                    y2={lowY}
                    stroke={wickColor}
                    strokeWidth={1}
                    opacity={0.95}
                  />
                  <rect
                    x={centerX - chartGeometry.candleBodyWidth / 2}
                    y={bodyY}
                    width={chartGeometry.candleBodyWidth}
                    height={bodyHeight}
                    fill={candleColor}
                    rx={1}
                  />
                </g>
              );
            })}

            {showLastPrice && lastPrice !== null && safeHistoryOffset === 0 && (
              <g>
                <line
                  x1={chartGeometry.leftPadding}
                  y1={chartGeometry.toY(lastPrice)}
                  x2={chartGeometry.leftPadding + chartGeometry.plotWidth}
                  y2={chartGeometry.toY(lastPrice)}
                  stroke={lastCandle && lastCandle.close >= lastCandle.open ? upColor : downColor}
                  strokeWidth={1}
                  strokeDasharray="4 3"
                  opacity={0.8}
                />
                <rect
                  x={chartGeometry.leftPadding + chartGeometry.plotWidth + 8}
                  y={clamp(chartGeometry.toY(lastPrice) - 9, chartGeometry.pricePlotTop, chartGeometry.pricePlotTop + chartGeometry.pricePlotHeight - 18)}
                  width={chartGeometry.rightPadding - 16}
                  height={18}
                  rx={4}
                  fill={lastCandle && lastCandle.close >= lastCandle.open ? upColor : downColor}
                />
                <text
                  x={chartGeometry.leftPadding + chartGeometry.plotWidth + 10}
                  y={clamp(chartGeometry.toY(lastPrice) + 4, chartGeometry.pricePlotTop + 12, chartGeometry.pricePlotTop + chartGeometry.pricePlotHeight - 6)}
                  fill="#ffffff"
                  fontSize={10}
                  fontWeight={600}
                >
                  {priceFormatter.format(lastPrice)}
                </text>
              </g>
            )}

            {Array.from({ length: 6 }).map((_, index) => {
              const candleIndex = Math.round(((displayedCandles.length - 1) * index) / 5);
              const candle = displayedCandles[candleIndex];
              if (!candle) return null;
              const x = chartGeometry.leftPadding + (chartGeometry.plotWidth / 5) * index;

              return (
                <text
                  key={`time-${candle.openTime}-${index}`}
                  x={x}
                  y={resolvedHeight - 6}
                  fill={textColor}
                  fontSize={10}
                  textAnchor="middle"
                  opacity={0.85}
                >
                  {axisTimeFormatter.format(new Date(candle.openTime))}
                </text>
              );
            })}

            {crosshair && displayedCandles[crosshair.displayIndex] && (
              <g>
                <line
                  x1={crosshair.x}
                  y1={chartGeometry.pricePlotTop}
                  x2={crosshair.x}
                  y2={chartGeometry.volumeTop + chartGeometry.volumeHeight}
                  stroke="rgba(15, 23, 42, 0.55)"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
                <line
                  x1={chartGeometry.leftPadding}
                  y1={crosshair.y}
                  x2={chartGeometry.leftPadding + chartGeometry.plotWidth}
                  y2={crosshair.y}
                  stroke="rgba(15, 23, 42, 0.55)"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />

                <rect
                  x={chartGeometry.leftPadding + chartGeometry.plotWidth + 8}
                  y={clamp(crosshair.y - 9, chartGeometry.pricePlotTop, chartGeometry.pricePlotTop + chartGeometry.pricePlotHeight - 18)}
                  width={chartGeometry.rightPadding - 16}
                  height={18}
                  rx={4}
                  fill="#334155"
                />
                <text
                  x={chartGeometry.leftPadding + chartGeometry.plotWidth + 12}
                  y={clamp(crosshair.y + 4, chartGeometry.pricePlotTop + 12, chartGeometry.pricePlotTop + chartGeometry.pricePlotHeight - 6)}
                  fill="#ffffff"
                  fontSize={10}
                  fontWeight={600}
                >
                  {priceFormatter.format(crosshairPrice ?? chartGeometry.maxPrice)}
                </text>

                <rect
                  x={clamp(crosshair.x - 34, chartGeometry.leftPadding, chartGeometry.leftPadding + chartGeometry.plotWidth - 68)}
                  y={resolvedHeight - 20}
                  width={68}
                  height={16}
                  rx={4}
                  fill="#334155"
                />
                <text
                  x={crosshair.x}
                  y={resolvedHeight - 8}
                  fill="#ffffff"
                  fontSize={10}
                  textAnchor="middle"
                >
                  {axisTimeFormatter.format(new Date(displayedCandles[crosshair.displayIndex].openTime))}
                </text>
              </g>
            )}
          </svg>
        ) : (
          <div
            style={{
              height: resolvedHeight,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: textColor,
              opacity: 0.75,
              fontSize: 13,
            }}
          >
            Waiting for live {normalizedSymbol} ticks...
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, color: textColor, fontSize: 12 }}>
        <div>
          Source: {normalizedCustomWsUrl ? 'Custom WebSocket' : 'Binance WebSocket'} ({streamLabel}) | View {displayedCandles.length}/{candles.length}
        </div>
        <div style={{ display: 'flex', gap: 16 }}>
          {showLastPrice && (
            <span>
              Last: {lastPrice !== null ? priceFormatter.format(lastPrice) : '-'}
            </span>
          )}
          <span>
            Tick: {lastTickAt ? timeFormatter.format(new Date(lastTickAt)) : '-'}
          </span>
        </div>
      </div>
      <div style={{ marginTop: 6, color: textColor, fontSize: 11, opacity: 0.75 }}>
        Scroll to pan history, drag to scrub, Shift/Ctrl + scroll to zoom, move cursor for crosshair.
      </div>

      {errorMessage && (
        <div style={{ marginTop: 8, color: '#ff7875', fontSize: 12 }}>
          {errorMessage}
        </div>
      )}
    </div>
  );
};

export default ForexChart;
