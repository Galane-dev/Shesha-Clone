import React from 'react';
import { RadarChartOutlined } from '@ant-design/icons';
import { ConfigurableFormItem } from '@/components';
import RealtimeVerdict, { IRealtimeVerdictProps } from '@/components/realtime-verdict';
import { IToolboxComponent } from '@/interfaces';
import { validateConfigurableComponentSettings } from '@/providers/form/utils';
import { getSettings } from './settingsForm';

const RealtimeVerdictComponent: IToolboxComponent<IRealtimeVerdictProps> = {
  type: 'realtimeVerdict',
  name: 'Realtime Verdict (SignalR)',
  icon: <RadarChartOutlined />,
  isInput: true,
  isOutput: true,
  Factory: ({ model }) => {
    return (
      <ConfigurableFormItem model={model} hideLabel>
        {(_, onChange) => (
          <RealtimeVerdict
            {...model}
            onSnapshotChange={model.propertyName ? onChange : undefined}
          />
        )}
      </ConfigurableFormItem>
    );
  },
  initModel: (model) => ({
    ...model,
    symbol: 'BTCUSDT',
    baseUrl: '',
    hubUrl: '/signalr',
    eventName: 'marketVerdictUpdated',
    useInitialFetch: false,
    initialEndpoint: '/api/services/app/MarketAnalytics/GetLatestRealtimeVerdict?symbol={symbol}',
    showConfidence: true,
    showCalculations: true,
    showEstimates: true,
    maxWidth: 780,
    hideLabel: true,
  }),
  settingsFormMarkup: getSettings,
  validateSettings: (model) => validateConfigurableComponentSettings(getSettings, model),
};

export default RealtimeVerdictComponent;
