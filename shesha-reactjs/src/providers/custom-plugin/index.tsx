'use client';

import React, { PropsWithChildren, useEffect } from 'react';
import { useSheshaApplication } from '@/providers/sheshaApplication';
import { TheComponents } from '@/designer-components';

export const CUSTOM_PLUGIN_NAME = 'Custom-Plugin';

export const CustomPlugin: React.FC<PropsWithChildren> = ({ children }) => {
  const { registerFormDesignerComponents } = useSheshaApplication();

  useEffect(() => {
    registerFormDesignerComponents(CUSTOM_PLUGIN_NAME, TheComponents);
  }, [registerFormDesignerComponents]);

  return <>{children}</>;
};
