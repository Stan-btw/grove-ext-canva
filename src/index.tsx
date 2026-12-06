import React from 'react';
import { defineExtension, type GroveExtensionModule } from '@grove/sdk';
import { CanvaView } from './canva/views/CanvaView';
import { canvaTools } from './canva/agent/canvaTools';

const ext: GroveExtensionModule & Record<string, unknown> = {
  id: 'canva',
  DashboardView: () => <CanvaView />,
  windows: {
    canva: () => <CanvaView />,
  },
  tools: canvaTools,
};

export default defineExtension(ext);
