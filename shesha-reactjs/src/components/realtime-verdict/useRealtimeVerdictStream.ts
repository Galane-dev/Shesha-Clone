import { HubConnection, HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSheshaApplication } from '@/providers/sheshaApplication';
import { IRealtimeVerdictSnapshot, RealtimeStreamState } from './types';

interface IUseRealtimeVerdictStreamArgs {
  symbol: string;
  baseUrl?: string;
  hubUrl: string;
  eventName: string;
  initialEndpoint: string;
  useInitialFetch: boolean;
  onSnapshotChange?: (value: IRealtimeVerdictSnapshot) => void;
}

interface IUseRealtimeVerdictStreamResult {
  snapshot: IRealtimeVerdictSnapshot | null;
  streamState: RealtimeStreamState;
  error: string | null;
}

const toNumber = (value: unknown): number | undefined => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
};

const toString = (value: unknown): string | undefined => {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
};

const buildSnapshot = (candidate: Record<string, unknown>, expectedSymbol: string): IRealtimeVerdictSnapshot | null => {
  const symbol = toString(candidate.symbol) ?? toString(candidate.marketSymbol) ?? expectedSymbol;
  if (symbol.toUpperCase() !== expectedSymbol.toUpperCase()) {
    return null;
  }

  const verdict = toString(candidate.verdict) ??
    toString(candidate.verdictLabel) ??
    toString(candidate.marketVerdict) ??
    '';
  const confidenceScore = toNumber(candidate.confidenceScore) ?? toNumber(candidate.confidence);
  const simpleMovingAverage = toNumber(candidate.simpleMovingAverage) ?? toNumber(candidate.sma);
  const relativeStrengthIndex = toNumber(candidate.relativeStrengthIndex) ?? toNumber(candidate.rsi);
  const estimateNext1Minute = toNumber(candidate.estimateNext1Minute) ??
    toNumber(candidate.nextOneMinuteEstimate) ??
    toNumber(candidate.estimate1m);
  const estimateNext5Minutes = toNumber(candidate.estimateNext5Minutes) ??
    toNumber(candidate.nextFiveMinuteEstimate) ??
    toNumber(candidate.estimate5m);
  const generatedAt = toString(candidate.generatedAt) ??
    toString(candidate.occurredAt) ??
    toString(candidate.timestamp) ??
    toString(candidate.evaluatedAt);

  if (!verdict && confidenceScore === undefined && simpleMovingAverage === undefined && relativeStrengthIndex === undefined) {
    return null;
  }

  return {
    symbol: expectedSymbol,
    verdict: verdict || 'Hold',
    confidenceScore,
    simpleMovingAverage,
    relativeStrengthIndex,
    estimateNext1Minute,
    estimateNext5Minutes,
    generatedAt,
  };
};

const parseSnapshotPayload = (payload: unknown, expectedSymbol: string): IRealtimeVerdictSnapshot | null => {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const queue: Record<string, unknown>[] = [];
  const root = payload as Record<string, unknown>;
  queue.push(root);

  const nestedKeys = ['result', 'data', 'payload', 'value', 'snapshot'];
  for (const key of nestedKeys) {
    const nested = root[key];
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      queue.push(nested as Record<string, unknown>);
    }
  }

  const args = root.args;
  if (Array.isArray(args)) {
    for (const arg of args) {
      if (arg && typeof arg === 'object' && !Array.isArray(arg)) {
        queue.push(arg as Record<string, unknown>);
      }
    }
  }

  for (const candidate of queue) {
    const snapshot = buildSnapshot(candidate, expectedSymbol);
    if (snapshot) {
      return snapshot;
    }
  }

  return null;
};

const normalizeHubUrl = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed) {
    return '/signalr';
  }

  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
};

const normalizeBaseUrl = (value: string): string => {
  return value.replace(/\/+$/, '');
};

const toAbsoluteUrl = (baseUrl: string, relativeOrAbsoluteUrl: string): string => {
  if (/^https?:\/\//i.test(relativeOrAbsoluteUrl)) {
    return relativeOrAbsoluteUrl;
  }

  const normalizedPath = relativeOrAbsoluteUrl.startsWith('/') ? relativeOrAbsoluteUrl : `/${relativeOrAbsoluteUrl}`;
  return `${normalizeBaseUrl(baseUrl)}${normalizedPath}`;
};

export const useRealtimeVerdictStream = ({
  symbol,
  baseUrl,
  hubUrl,
  eventName,
  initialEndpoint,
  useInitialFetch,
  onSnapshotChange,
}: IUseRealtimeVerdictStreamArgs): IUseRealtimeVerdictStreamResult => {
  const { backendUrl } = useSheshaApplication();
  const [snapshot, setSnapshot] = useState<IRealtimeVerdictSnapshot | null>(null);
  const [streamState, setStreamState] = useState<RealtimeStreamState>('connecting');
  const [error, setError] = useState<string | null>(null);
  const connectionRef = useRef<HubConnection | null>(null);
  const onSnapshotChangeRef = useRef(onSnapshotChange);

  const resolvedBaseUrl = useMemo(() => {
    const configured = baseUrl?.trim();
    return configured ? configured : backendUrl;
  }, [backendUrl, baseUrl]);

  const connectionUrl = useMemo(() => {
    return `${normalizeBaseUrl(resolvedBaseUrl)}${normalizeHubUrl(hubUrl)}`;
  }, [resolvedBaseUrl, hubUrl]);

  const initialUrl = useMemo(() => {
    const templated = initialEndpoint.replace(/\{symbol\}/gi, symbol);
    return toAbsoluteUrl(resolvedBaseUrl, templated);
  }, [initialEndpoint, resolvedBaseUrl, symbol]);

  useEffect(() => {
    onSnapshotChangeRef.current = onSnapshotChange;
  }, [onSnapshotChange]);

  useEffect(() => {
    if (!useInitialFetch || !initialUrl || typeof fetch === 'undefined') {
      return () => undefined;
    }

    const controller = new AbortController();

    const run = async (): Promise<void> => {
      try {
        const response = await fetch(initialUrl, { signal: controller.signal });
        if (!response.ok) {
          return;
        }

        const payload = await response.json();
        const nextSnapshot = parseSnapshotPayload(payload, symbol);
        if (!nextSnapshot) {
          return;
        }

        setSnapshot(nextSnapshot);
        onSnapshotChangeRef.current?.(nextSnapshot);
      } catch {
        // Best-effort hydration only. Live stream is still authoritative.
      }
    };

    void run();

    return () => {
      controller.abort();
    };
  }, [initialUrl, symbol, useInitialFetch]);

  useEffect(() => {
    setStreamState('connecting');
    setError(null);

    const connection = new HubConnectionBuilder()
      .withUrl(connectionUrl)
      .withAutomaticReconnect([0, 1000, 3000, 5000, 10000, 20000])
      .configureLogging(LogLevel.Warning)
      .build();

    connectionRef.current = connection;

    connection.on(eventName, (payload: unknown) => {
      const nextSnapshot = parseSnapshotPayload(payload, symbol);
      if (!nextSnapshot) {
        return;
      }

      setSnapshot(nextSnapshot);
      onSnapshotChangeRef.current?.(nextSnapshot);
    });

    connection.onreconnecting(() => {
      setStreamState('reconnecting');
    });

    connection.onreconnected(() => {
      setStreamState('connected');
      setError(null);
    });

    connection.onclose(() => {
      setStreamState('disconnected');
    });

    connection.start()
      .then(() => {
        setStreamState('connected');
        setError(null);
      })
      .catch(() => {
        setStreamState('error');
        setError('Could not connect to SignalR stream.');
      });

    return () => {
      const current = connectionRef.current;
      connectionRef.current = null;

      if (current) {
        current.off(eventName);
        void current.stop();
      }
    };
  }, [connectionUrl, eventName, symbol]);

  return {
    snapshot,
    streamState,
    error,
  };
};
