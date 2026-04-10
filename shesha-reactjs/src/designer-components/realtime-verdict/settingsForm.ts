import { SettingsFormMarkupFactory } from '@/interfaces';
import { nanoid } from '@/utils/uuid';
import { FormLayout } from 'antd/lib/form/Form';

export const getSettings: SettingsFormMarkupFactory = ({ fbf }) => {
  const tabsId = nanoid();
  const commonTabId = nanoid();
  const streamTabId = nanoid();
  const displayTabId = nanoid();
  const securityTabId = nanoid();

  return {
    components: fbf()
      .addSearchableTabs({
        id: tabsId,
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
              .toJson()],
          },
          {
            key: 'stream',
            title: 'SignalR',
            id: streamTabId,
            components: [...fbf()
              .addSettingsInput({
                id: nanoid(),
                inputType: 'textField',
                propertyName: 'baseUrl',
                label: 'Backend Base URL',
                parentId: streamTabId,
                jsSetting: true,
                description: 'Optional. Example: https://localhost:44362',
              })
              .addSettingsInput({
                id: nanoid(),
                inputType: 'textField',
                propertyName: 'hubUrl',
                label: 'Hub URL',
                parentId: streamTabId,
                jsSetting: true,
                validate: {
                  required: true,
                },
              })
              .addSettingsInput({
                id: nanoid(),
                inputType: 'textField',
                propertyName: 'eventName',
                label: 'Event Name',
                parentId: streamTabId,
                jsSetting: true,
                validate: {
                  required: true,
                },
              })
              .addSettingsInput({
                id: nanoid(),
                inputType: 'switch',
                propertyName: 'useInitialFetch',
                label: 'Initial API Fetch',
                parentId: streamTabId,
                jsSetting: true,
              })
              .addSettingsInput({
                id: nanoid(),
                inputType: 'textField',
                propertyName: 'initialEndpoint',
                label: 'Initial Endpoint',
                parentId: streamTabId,
                jsSetting: true,
                description: 'Supports {symbol} placeholder.',
              })
              .toJson()],
          },
          {
            key: 'display',
            title: 'Display',
            id: displayTabId,
            components: [...fbf()
              .addSettingsInput({
                id: nanoid(),
                inputType: 'numberField',
                propertyName: 'maxWidth',
                label: 'Max Width',
                parentId: displayTabId,
                jsSetting: true,
                min: 360,
                max: 1400,
              })
              .addSettingsInputRow({
                id: nanoid(),
                parentId: displayTabId,
                inputs: [
                  {
                    type: 'switch',
                    id: nanoid(),
                    propertyName: 'showConfidence',
                    label: 'Show Confidence',
                    jsSetting: true,
                  },
                  {
                    type: 'switch',
                    id: nanoid(),
                    propertyName: 'showCalculations',
                    label: 'Show Calculations',
                    jsSetting: true,
                  },
                  {
                    type: 'switch',
                    id: nanoid(),
                    propertyName: 'showEstimates',
                    label: 'Show Estimates',
                    jsSetting: true,
                  },
                ],
              })
              .toJson()],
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
              .toJson()],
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
