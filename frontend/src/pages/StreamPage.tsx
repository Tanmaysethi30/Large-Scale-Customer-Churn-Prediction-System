import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pause, Play, Trash2 } from 'lucide-react';
import { api, USE_MOCK } from '../lib/api';
import { StreamEventSchema, type StreamEvent } from '../lib/schemas';
import { RiskBadge } from '../components/common/RiskBadge';

export function StreamPage() {
  const navigate = useNavigate();
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [riskFilter, setRiskFilter] = useState('all');
  const [events, setEvents] = useState<StreamEvent[]>([]);
  const [status, setStatus] = useState<'connecting' | 'streaming' | 'paused' | 'error'>('connecting');
  const sourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!playing) {
      sourceRef.current?.close();
      sourceRef.current = null;
      setStatus('paused');
      return;
    }

    if (USE_MOCK) {
      setStatus('streaming');
      let seq = 0;
      const timer = setInterval(() => {
        seq += 1;
        const prob = Number((0.28 + ((seq * 17) % 68) / 100).toFixed(4));
        const level = prob >= 0.78 ? 'critical' : prob >= 0.55 ? 'high' : prob >= 0.3 ? 'medium' : 'low';
        if (riskFilter !== 'all' && level !== riskFilter) return;
        const evt: StreamEvent = {
          event_id: `EVT-${String(seq).padStart(6, '0')}`,
          customer_id: `CUST-${String(100 + seq).padStart(6, '0')}`,
          customer_name: `Subscriber #${seq}`,
          region: ['North America', 'Europe', 'APAC', 'LATAM'][seq % 4],
          plan_tier: ['basic', 'standard', 'pro', 'enterprise'][seq % 4],
          event_type: level === 'critical' ? 'risk_threshold_crossed' : 'usage_drop',
          severity: level === 'critical' || level === 'high' ? 'alert' : 'warning',
          risk_level: level,
          churn_probability: prob,
          delta: 0.04,
          monthly_charges: 84,
          message: 'Weekly usage dropped below threshold',
          timestamp: new Date().toISOString(),
        };
        setEvents((prev) => [evt, ...prev].slice(0, 60));
      }, Math.max(200, Math.round(1400 / speed)));
      return () => clearInterval(timer);
    }

    setStatus('connecting');
    const url = api.streamUrl(speed, riskFilter);
    const es = new EventSource(url, { withCredentials: true });
    sourceRef.current = es;

    const onEvent = (raw: MessageEvent) => {
      try {
        const parsed = StreamEventSchema.safeParse(JSON.parse(raw.data));
        if (parsed.success) {
          setStatus('streaming');
          setEvents((prev) => [parsed.data, ...prev].slice(0, 60));
        }
      } catch {
        // Ignore malformed frame
      }
    };

    es.addEventListener('customer_event', onEvent);
    es.addEventListener('risk_alert', onEvent);
    es.onopen = () => setStatus('streaming');
    es.onerror = () => setStatus('error');

    return () => {
      es.close();
      sourceRef.current = null;
    };
  }, [playing, speed, riskFilter]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
            Server-Sent Events · GET /api/v1/stream
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium">Live Telemetry Stream</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm font-medium"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? 'Pause' : 'Play'}</span>
          </button>

          <select
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            aria-label="Replay speed multiplier"
            className="px-2.5 py-1.5 rounded-sm border border-border bg-surface text-ink font-mono"
          >
            <option value={0.5}>0.5x speed</option>
            <option value={1}>1x speed</option>
            <option value={2}>2x speed</option>
            <option value={5}>5x speed</option>
            <option value={10}>10x speed</option>
          </select>

          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            aria-label="Filter stream by risk level"
            className="px-2.5 py-1.5 rounded-sm border border-border bg-surface text-ink"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical Only</option>
            <option value="high">High Only</option>
            <option value="medium">Medium Only</option>
          </select>

          <button
            type="button"
            onClick={() => setEvents([])}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-sm border border-border bg-surface text-ink-muted hover:text-ink"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear
          </button>
        </div>
      </header>

      {/* Dark Editorial Stream Console */}
      <section
        className="rounded-md border overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-dark-panel)',
          borderColor: 'var(--border-dark)',
          color: 'var(--text-sidebar)',
        }}
      >
        <div
          className="flex items-center justify-between px-4 py-2.5 border-b font-mono text-[11px]"
          style={{ borderColor: 'var(--border-dark)' }}
        >
          <span className="uppercase tracking-wider">
            Feed Status: <strong className="text-white">{status}</strong>
          </span>
          <span className="opacity-70 tabular-nums">
            Buffered events: {events.length} · Speed: {speed}x
          </span>
        </div>

        <div className="max-h-[540px] overflow-y-auto divide-y" style={{ borderColor: 'var(--border-dark)' }}>
          {events.length === 0 ? (
            <div className="px-5 py-10 text-center font-mono text-xs opacity-65">
              Waiting for incoming customer risk events...
            </div>
          ) : (
            events.map((ev) => (
              <div
                key={`${ev.event_id}-${ev.timestamp}`}
                onClick={() => navigate(`/customers?inspect=${ev.customer_id}`)}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-white/5 cursor-pointer transition-colors text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-[11px] opacity-60 tabular-nums">
                    {new Date(ev.timestamp).toLocaleTimeString()}
                  </span>
                  <span className="font-mono font-medium text-white">{ev.customer_id}</span>
                  <span className="opacity-80 truncate">{ev.message}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-[11px] opacity-75">
                    {ev.plan_tier} · {ev.region}
                  </span>
                  <span className="font-mono tabular-nums font-medium">
                    {(ev.churn_probability * 100).toFixed(1)}%
                  </span>
                  <RiskBadge level={ev.risk_level} />
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
