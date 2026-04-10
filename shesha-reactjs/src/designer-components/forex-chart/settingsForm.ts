import { SettingsFormMarkupFactory } from '@/interfaces';
import { nanoid } from '@/utils/uuid';
import { FormLayout } from 'antd/lib/form/Form';

export const getSettings: SettingsFormMarkupFactory = ({ fbf }) => {
  const searchableTabsId = nanoid();
  const commonTabId = nanoid();
  const streamTabId = nanoid();
  const appearanceTabId = nanoid();
  const securityTabId = nanoid();

  return {
    components: fbf()
      .addSearchableTabs({
        id: searchableTabsId,
        propertyName: 'settingsTabs',
        parentId: 'root',
        label: 'Settings',
        hideLabel: true,
        labelAlign: 'right',
        size: 'small',
        tabs: [
          {
            key: 'common',
            title: 'Common',
            id: commonTabId,
            components: [...fbf()
              .addContextPropertyAutocomplete({
                id: nanoid(),
                propertyName: 'propertyName',
                parentId: commonTabId,
                label: 'Property Name',
                size: 'small',
                validate: {
                  required: false,
                },
                jsSetting: true,
                styledLabel: true,
              })
              .addSettingsInputRow({
                id: nanoid(),
                parentId: commonTabId,
                inputs: [
                  {
                    type: 'textField',
                    id: nanoid(),
                    propertyName: 'symbol',
                    label: 'Symbol',
                    jsSetting: true,
                    validate: {
                      required: true,
                    },
                  },
                  {
                    type: 'switch',
                    id: nanoid(),
                    propertyName: 'hidden',
                    label: 'Hide',
                    jsSetting: true,
                  },
                ],
              })
              .toJson(),
            ],
          },
          {
            key: 'stream',
            title: 'Stream',
            id: streamTabId,
            components: [...fbf()
              .addSettingsInput({
                id: nanoid(),
                inputType: 'textField',
                propertyName: 'customWsUrl',
                label: 'Custom WebSocket URL',
                parentId: streamTabId,
                jsSetting: true,
                description: 'Optional full wss:// URL. Supports {symbol} placeholder. When set, it overrides base URL + stream name.',
              })
              .addSettingsInput({
                id: nanoid(),
                inputType: 'textField',
                propertyName: 'streamBaseUrl',
                label: 'Stream Base URL',
                parentId: streamTabId,
                jsSetting: true,
                validate: {
                  required: true,
                },
                description: 'Used when Custom WebSocket URL is empty.',
              })
              .addSettingsInput({
                id: nanoid(),
                inputType: 'textField',
                propertyName: 'streamName',
                label: 'Stream Name Override',
                parentId: streamTabId,
                jsSetting: true,
                description: 'Optional. Supports {symbol}. When empty, Fintex uses {symbol}@trade.',
              })
              .addSettingsInputRow({
                id: nanoid(),
                parentId: streamTabId,
                inputs: [
                  {
                    type: 'numberField',
                    id: nanoid(),
                    propertyName: 'intervalSeconds',
                    label: 'Interval (sec)',
                    jsSetting: true,
                    min: 1,
                    max: 3600,
                    validate: {
                      required: true,
                    },
                  },
                  {
                    type: 'numberField',
                    id: nanoid(),
                    propertyName: 'maxCandles',
                    label: 'Max Candles',
                    jsSetting: true,
                    min: 20,
                    max: 500,
                    validate: {
                      required: true,
                    },
                  },
                ],
              })
              .addSettingsInput({
                id: nanoid(),
                inputType: 'numberField',
                propertyName: 'chartHeight',
                label: 'Chart Height',
                parentId: streamTabId,
                jsSetting: true,
                min: 220,
                max: 700,
              })
              .addSettingsInputRow({
                id: nanoid(),
                parentId: streamTabId,
                inputs: [
                  {
                    type: 'switch',
                    id: nanoid(),
                    propertyName: 'showStatus',
                    label: 'Show Status',
                    jsSetting: true,
                  },
                  {
                    type: 'switch',
                    id: nanoid(),
                    propertyName: 'showLastPrice',
                    label: 'Show Last Price',
                    jsSetting: true,
                  },
                  {
                    type: 'switch',
                    id: nanoid(),
                    propertyName: 'showGrid',
                    label: 'Show Grid',
                    jsSetting: true,
                  },
                ],
              })
              .toJson(),
            ],
          },
          {
            key: 'appearance',
            title: 'Appearance',
            id: appearanceTabId,
            components: [...fbf()
              .addSettingsInputRow({
                id: nanoid(),
                parentId: appearanceTabId,
                inputs: [
                  {
                    type: 'colorPicker',
                    id: nanoid(),
                    propertyName: 'upColor',
                    label: 'Up Color',
                    jsSetting: true,
                  },
                  {
                    type: 'colorPicker',
                    id: nanoid(),
                    propertyName: 'downColor',
                    label: 'Down Color',
                    jsSetting: true,
                  },
                  {
                    type: 'colorPicker',
                    id: nanoid(),
                    propertyName: 'wickColor',
                    label: 'Wick Color',
                    jsSetting: true,
                  },
                ],
              })
              .addSettingsInputRow({
                id: nanoid(),
                parentId: appearanceTabId,
                inputs: [
                  {
                    type: 'colorPicker',
                    id: nanoid(),
                    propertyName: 'gridColor',
                    label: 'Grid Color',
                    jsSetting: true,
                  },
                  {
                    type: 'colorPicker',
                    id: nanoid(),
                    propertyName: 'textColor',
                    label: 'Text Color',
                    jsSetting: true,
                  },
                  {
                    type: 'colorPicker',
                    id: nanoid(),
                    propertyName: 'backgroundColor',
                    label: 'Background',
                    jsSetting: true,
                  },
                ],
              })
              .toJson(),
            ],
          },
          {
            key: 'security',
            title: 'Security',
            id: securityTabId,
            components: [...fbf()
              .addSettingsInput({
                id: nanoid(),
                inputType: 'permissions',
                propertyName: 'permissions',
                label: 'Permissions',
                size: 'small',
                parentId: securityTabId,
                tooltip: 'Enter a list of permissions associated with this component',
                jsSetting: true,
              })
              .toJson(),
            ],
          },
        ],
      })
      .toJson(),
    formSettings: {
      colon: false,
      layout: 'vertical' as FormLayout,
      labelCol: { span: 24 },
      wrapperCol: { span: 24 },
    },
  };
};
