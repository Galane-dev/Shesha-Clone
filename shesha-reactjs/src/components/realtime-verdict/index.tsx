import React, { useMemo } from 'react';
import { IRealtimeVerdictProps, RealtimeStreamState } from './types';
import { useRealtimeVerdictStream } from './useRealtimeVerdictStream';

const STATUS_COLORS: Record<RealtimeStreamState, string> = {
  connecting: '#faad14',
  connected: '#52c41a',
  reconnecting: '#fa8c16',
  disconnected: '#8c8c8c',
  error: '#ff4d4f',
};

const DEFAULT_HUB_URL = '/signalr';
const DEFAULT_EVENT_NAME = 'marketVerdictUpdated';
const DEFAULT_SYMBOL = 'BTCUSDT';
const DEFAULT_INITIAL_ENDPOINT = '/api/services/app/MarketAnalytics/GetLatestRealtimeVerdict?symbol={symbol}';

const numberFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const timeFormatter = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

const RealtimeVerdict: React.FC<IRealtimeVerdictProps> = ({
  symbol = DEFAULT_SYMBOL,
  baseUrl,
  hubUrl = DEFAULT_HUB_URL,
  eventName = DEFAULT_EVENT_NAME,
  useInitialFetch = true,
  initialEndpoint = DEFAULT_INITIAL_ENDPOINT,
  showConfidence = true,
  showCalculations = true,
  showEstimates = true,
  maxWidth = 780,
  hidden,
  onSnapshotChange,
}) => {
  const normalizedSymbol = useMemo(() => symbol.trim().toUpperCase(), [symbol]);
  const { snapshot, streamState, error } = useRealtimeVerdictStream({
    symbol: normalizedSymbol,
    baseUrl,
    hubUrl,
    eventName,
    useInitialFetch,
    initialEndpoint,
    onSnapshotChange,
  });

  if (hidden) {
    return null;
  }

  return (
    <div
      style={{
        width: '100%',
        maxWidth,
        border: '1px solid #d9d9d9',
        borderRadius: 8,
        padding: 12,
        background: '#ffffff',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 10 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: '#0f172a' }}>
            Realtime Verdict
          </span>
          <span style={{ fontSize: 12, color: '#64748b' }}>
            {normalizedSymbol}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#334155' }}>
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: '50%',
              background: STATUS_COLORS[streamState],
            }}
          />
          <span style={{ textTransform: 'capitalize' }}>{streamState}</span>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          gap: 10,
        }}
      >
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 10 }}>
          <div style={{ fontSize: 11, color: '#64748b' }}>Verdict</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#0f172a' }}>
            {snapshot?.verdict ?? 'Waiting...'}
          </div>
        </div>

        {showConfidence && (
          <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 10 }}>
            <div style={{ fontSize: 11, color: '#64748b' }}>Confidence</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#0f172a' }}>
              {snapshot?.confidenceScore !== undefined ? `${numberFormatter.format(snapshot.confidenceScore)}%` : '-'}
            </div>
          </div>
        )}

        {showCalculations && (
          <>
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 10 }}>
              <div style={{ fontSize: 11, color: '#64748b' }}>SMA</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#0f172a' }}>
                {snapshot?.simpleMovingAverage !== undefined ? numberFormatter.format(snapshot.simpleMovingAverage) : '-'}
              </div>
            </div>
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 10 }}>
              <div style={{ fontSize: 11, color: '#64748b' }}>RSI</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#0f172a' }}>
                {snapshot?.relativeStrengthIndex !== undefined ? numberFormatter.format(snapshot.relativeStrengthIndex) : '-'}
              </div>
            </div>
          </>
        )}

        {showEstimates && (
          <>
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 10 }}>
              <div style={{ fontSize: 11, color: '#64748b' }}>Estimate (1m)</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#0f172a' }}>
                {snapshot?.estimateNext1Minute !== undefined ? numberFormatter.format(snapshot.estimateNext1Minute) : '-'}
              </div>
            </div>
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 10 }}>
              <div style={{ fontSize: 11, color: '#64748b' }}>Estimate (5m)</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#0f172a' }}>
                {snapshot?.estimateNext5Minutes !== undefined ? numberFormatter.format(snapshot.estimateNext5Minutes) : '-'}
              </div>
            </div>
          </>
        )}
      </div>

      <div style={{ marginTop: 10, fontSize: 11, color: '#64748b' }}>
        Updated: {snapshot?.generatedAt ? timeFormatter.format(new Date(snapshot.generatedAt)) : 'Waiting for stream data...'}
      </div>

      {error && (
        <div style={{ marginTop: 8, color: '#dc2626', fontSize: 12 }}>
          {error}
        </div>
      )}
    </div>
  );
};

export default RealtimeVerdict;
export type { IRealtimeVerdictProps, IRealtimeVerdictSnapshot } from './types';
