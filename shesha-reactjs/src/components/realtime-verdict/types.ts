import { IConfigurableFormComponent } from '@/providers/form/models';

export type RealtimeStreamState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected' | 'error';

export interface IRealtimeVerdictSnapshot {
  symbol: string;
  verdict: string;
  confidenceScore?: number;
  simpleMovingAverage?: number;
  relativeStrengthIndex?: number;
  estimateNext1Minute?: number;
  estimateNext5Minutes?: number;
  generatedAt?: string;
}

export interface IRealtimeVerdictProps extends IConfigurableFormComponent {
  symbol?: string;
  baseUrl?: string;
  hubUrl?: string;
  eventName?: string;
  useInitialFetch?: boolean;
  initialEndpoint?: string;
  showConfidence?: boolean;
  showCalculations?: boolean;
  showEstimates?: boolean;
  maxWidth?: number;
  onSnapshotChange?: (value: IRealtimeVerdictSnapshot) => void;
}
