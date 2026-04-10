import { IToolboxComponentGroup } from '@/interfaces';
import ForexChartComponent from './forex-chart';
import RealtimeVerdictComponent from './realtime-verdict';

export const TheComponents: IToolboxComponentGroup[] = [
  {
    name: 'Custom Components',
    components: [ForexChartComponent, RealtimeVerdictComponent],
    visible: true,
  },
];
