declare module 'react-plotly.js' {
  import type { ComponentType } from 'react';
  export interface PlotParams {
    data: Array<Record<string, unknown>>;
    layout?: Record<string, unknown>;
    config?: Record<string, unknown>;
    style?: React.CSSProperties;
    className?: string;
    useResizeHandler?: boolean;
  }
  const Plot: ComponentType<PlotParams>;
  export default Plot;
}

declare module 'react-plotly.js/factory' {
  import type { ComponentType } from 'react';
  import type { PlotParams } from 'react-plotly.js';
  export default function createPlotlyComponent(plotly: unknown): ComponentType<PlotParams>;
}

declare module 'plotly.js-dist-min' {
  const Plotly: unknown;
  export default Plotly;
}
