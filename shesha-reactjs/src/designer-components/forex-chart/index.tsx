import React from 'react';
import { AreaChartOutlined } from '@ant-design/icons';
import { ConfigurableFormItem } from '@/components';
import ForexChart, { IForexChartProps } from '@/components/forex-chart';
import { IToolboxComponent } from '@/interfaces';
import { validateConfigurableComponentSettings } from '@/providers/form/utils';
import { getSettings } from './settingsForm';

const ForexChartComponent: IToolboxComponent<IForexChartProps> = {
  type: 'forexChart',
  name: 'Forex Chart (Live)',
  icon: <AreaChartOutlined />,
  isInput: true,
  isOutput: true,
  preserveDimensionsInDesigner: ['height'],
  Factory: ({ model }) => {
    return (
      <ConfigurableFormItem model={model} hideLabel>
        {(_, onChange) => (
          <ForexChart
            {...model}
            onLastPriceChange={model.propertyName ? onChange : undefined}
          />
        )}
      </ConfigurableFormItem>
    );
  },
  initModel: (model) => ({
    ...model,
    symbol: 'BTCUSDT',
    customWsUrl: '',
    streamBaseUrl: 'wss://stream.binance.com:9443/ws',
    streamName: '',
    intervalSeconds: 60,
    maxCandles: 120,
    chartHeight: 360,
    showGrid: true,
    showStatus: true,
    showLastPrice: true,
    upColor: '#22ab94',
    downColor: '#f23645',
    wickColor: '#475569',
    gridColor: 'rgba(148,163,184,0.35)',
    textColor: '#0f172a',
    backgroundColor: '#ffffff',
    hideLabel: true,
  }),
  settingsFormMarkup: getSettings,
  validateSettings: (model) => validateConfigurableComponentSettings(getSettings, model),
};

export default ForexChartComponent;
