import { IToolboxComponentGroup } from '@/interfaces';
import ForexChartComponent from './forex-chart';

export const TheComponents: IToolboxComponentGroup[] = [
  {
    name: 'Custom Components',
    components: [ForexChartComponent],
    visible: true,
  },
];
