import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { EditorialPlot, useChartTokens } from '../components/charts/EditorialPlot';
import { PageSkeleton } from '../components/common/Skeleton';

export function ModelMonitorPage() {
  const tokens = useChartTokens();
  const { data, isLoading } = useQuery({
    queryKey: ['model-metrics'],
    queryFn: () => api.modelMetrics(),
  });

  if (isLoading || !data) return <PageSkeleton />;

  const { current, history } = data;
  const cm = current.confusion_matrix;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
            Spark MLlib Evaluation · {current.algorithm}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium">Model Monitor</h1>
        </div>
        <span className="font-mono text-xs px-2.5 py-1 rounded-sm bg-accent-soft text-accent">
          Active: {current.version}
        </span>
      </header>

      {/* Evaluation Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-6 border-b border-border pb-6">
        <div className="lg:border-r lg:border-border lg:pr-5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">AUC-ROC</div>
          <div className="mt-1.5 font-serif text-3xl font-medium tabular-nums">
            {current.auc_roc.toFixed(4)}
          </div>
          <div className="mt-1 text-[11px] text-ink-muted">Holdout discrimination</div>
        </div>
        <div className="lg:border-r lg:border-border lg:pr-5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">Precision</div>
          <div className="mt-1.5 font-serif text-3xl font-medium tabular-nums">
            {(current.precision * 100).toFixed(1)}%
          </div>
          <div className="mt-1 text-[11px] text-ink-muted">Positive predictive value</div>
        </div>
        <div className="lg:border-r lg:border-border lg:pr-5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">Recall</div>
          <div className="mt-1.5 font-serif text-3xl font-medium tabular-nums">
            {(current.recall * 100).toFixed(1)}%
          </div>
          <div className="mt-1 text-[11px] text-ink-muted">True churners captured</div>
        </div>
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">F1 Score</div>
          <div className="mt-1.5 font-serif text-3xl font-medium tabular-nums">
            {current.f1_score.toFixed(4)}
          </div>
          <div className="mt-1 text-[11px] text-ink-muted tabular-nums">
            Trained on {current.training_rows.toLocaleString()} rows
          </div>
        </div>
      </section>

      {/* Confusion Matrix + Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 rounded-md border border-border bg-surface p-5">
          <h2 className="font-serif text-lg font-medium">Test Holdout Confusion Matrix</h2>
          <p className="text-xs text-ink-muted mb-2">
            Observed vs predicted churn labels on 20% validation split
          </p>
          <EditorialPlot
            height={270}
            data={[
              {
                z: [
                  [cm.fn, cm.tp],
                  [cm.tn, cm.fp],
                ],
                x: ['Predicted Retained (0)', 'Predicted Churn (1)'],
                y: ['Actual Churn (1)', 'Actual Retained (0)'],
                type: 'heatmap',
                showscale: false,
                colorscale: [
                  [0, tokens.surface],
                  [1, tokens.accent],
                ],
                text: [
                  [`FN: ${cm.fn.toLocaleString()}`, `TP: ${cm.tp.toLocaleString()}`],
                  [`TN: ${cm.tn.toLocaleString()}`, `FP: ${cm.fp.toLocaleString()}`],
                ],
                texttemplate: '%{text}',
                textfont: { family: '"IBM Plex Mono", monospace', size: 12 },
              },
            ]}
            layout={{
              margin: { t: 20, r: 20, b: 44, l: 130 },
            }}
          />
        </div>

        <div className="lg:col-span-6 rounded-md border border-border bg-surface overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border">
            <h2 className="font-serif text-lg font-medium">Training Version History</h2>
            <p className="text-xs text-ink-muted">
              Sequential PySpark MLlib runs recorded in MongoDB
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-alt/50 text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                  <th className="py-2.5 px-3 font-medium">Version</th>
                  <th className="py-2.5 px-3 font-medium">Algorithm</th>
                  <th className="py-2.5 px-3 font-medium text-right">AUC</th>
                  <th className="py-2.5 px-3 font-medium text-right">F1</th>
                  <th className="py-2.5 px-3 font-medium text-right">Rows</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {history.map((item) => (
                  <tr key={item.version} className={item.is_active ? 'bg-accent-soft/70' : ''}>
                    <td className="py-2.5 px-3 font-mono font-medium">
                      {item.version}
                      {item.is_active && (
                        <span className="ml-2 text-[10px] uppercase text-accent">Active</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-ink-muted">{item.algorithm}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {item.auc_roc.toFixed(4)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {item.f1_score.toFixed(4)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {item.training_rows.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
