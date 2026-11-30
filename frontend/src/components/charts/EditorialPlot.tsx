import { useMemo } from 'react';
import createPlotlyComponent from 'react-plotly.js/factory';
import Plotly from 'plotly.js-dist-min';
import { useWorkspaceStore } from '../../store/workspaceStore';

const Plot = createPlotlyComponent(Plotly);

export function useChartTokens() {
  const theme = useWorkspaceStore((s) => s.theme);
  return useMemo(() => {
    const styles = getComputedStyle(document.documentElement);
    const read = (name: string, fallback: string) =>
      styles.getPropertyValue(name).trim() || fallback;
    return {
      theme,
      ink: read('--text-ink', '#1C1B19'),
      muted: read('--text-muted', '#5A564E'),
      surface: read('--bg-surface', '#FDFCF9'),
      hairline: read('--border-hairline', '#DCD6CA'),
      accent: read('--accent', '#0F625B'),
      chart1: read('--chart-1', '#0F625B'),
      chart2: read('--chart-2', '#526A7E'),
      chart3: read('--chart-3', '#8F6D3B'),
      chart4: read('--chart-4', '#A64B33'),
      riskLow: read('--risk-low', '#25684E'),
      riskMedium: read('--risk-medium', '#8E5F11'),
      riskHigh: read('--risk-high', '#A94429'),
      riskCritical: read('--risk-critical', '#871F1F'),
    };
  }, [theme]);
}

interface EditorialPlotProps {
  data: Array<Record<string, unknown>>;
  layout?: Record<string, unknown>;
  height?: number;
  className?: string;
}

export function EditorialPlot({
  data,
  layout = {},
  height = 300,
  className = '',
}: EditorialPlotProps) {
  const tokens = useChartTokens();

  const mergedLayout = useMemo(
    () => ({
      autosize: true,
      height,
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(0,0,0,0)',
      font: {
        family: '"IBM Plex Sans", sans-serif',
        size: 11,
        color: tokens.muted,
      },
      margin: { t: 20, r: 18, b: 36, l: 44 },
      xaxis: {
        gridcolor: tokens.hairline,
        gridwidth: 1,
        zeroline: false,
        linecolor: tokens.hairline,
        tickfont: { family: '"IBM Plex Mono", monospace', size: 10, color: tokens.muted },
        ...(layout.xaxis as Record<string, unknown> | undefined),
      },
      yaxis: {
        gridcolor: tokens.hairline,
        gridwidth: 1,
        zeroline: false,
        linecolor: tokens.hairline,
        tickfont: { family: '"IBM Plex Mono", monospace', size: 10, color: tokens.muted },
        ...(layout.yaxis as Record<string, unknown> | undefined),
      },
      ...layout,
    }),
    [height, layout, tokens],
  );

  return (
    <div className={`w-full min-w-0 overflow-hidden ${className}`}>
      <Plot
        data={data}
        layout={mergedLayout}
        config={{ displayModeBar: false, responsive: true }}
        useResizeHandler
        style={{ width: '100%', height }}
      />
    </div>
  );
}
