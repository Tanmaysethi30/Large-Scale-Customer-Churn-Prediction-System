import { Check } from 'lucide-react';
import { API_BASE_URL, USE_MOCK } from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { useWorkspaceStore, type ThemeId } from '../store/workspaceStore';

const THEMES: Array<{
  id: ThemeId;
  name: string;
  description: string;
  canvas: string;
  surface: string;
  sidebar: string;
  accent: string;
}> = [
  {
    id: 'paper',
    name: 'Paper',
    description: 'Warm off-white ledger with deep ink sidebar and muted teal accent.',
    canvas: '#F5F3EE',
    surface: '#FDFCF9',
    sidebar: '#1A1917',
    accent: '#0F625B',
  },
  {
    id: 'cool-gray',
    name: 'Cool Gray',
    description: 'Neutral light stone surface with slate sidebar and ink blue accent.',
    canvas: '#EFF1F4',
    surface: '#FFFFFF',
    sidebar: '#1E2530',
    accent: '#1E4E8C',
  },
  {
    id: 'sand',
    name: 'Sand',
    description: 'Warm archival beige paired with dark espresso sidebar and burnt orange.',
    canvas: '#F3ECE1',
    surface: '#FAF6EE',
    sidebar: '#2A2118',
    accent: '#A9441C',
  },
  {
    id: 'mist',
    name: 'Mist',
    description: 'Soft green-gray paper with botanical pine sidebar and deep moss accent.',
    canvas: '#EDF2EE',
    surface: '#F8FBF9',
    sidebar: '#16271F',
    accent: '#1C6B4F',
  },
];

export function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const { theme, setTheme } = useWorkspaceStore();

  return (
    <div className="space-y-8">
      <header className="border-b border-border pb-4">
        <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
          Appearance & Access Control
        </p>
        <h1 className="mt-1 font-serif text-3xl font-medium">Workspace Settings</h1>
      </header>

      {/* Theme Switcher */}
      <section className="space-y-4">
        <div>
          <h2 className="font-serif text-xl font-medium">Editorial Color Themes</h2>
          <p className="text-xs text-ink-muted">
            All four themes keep the workspace light-dominant with one anchored dark sidebar.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {THEMES.map((item) => {
            const active = theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTheme(item.id)}
                className={`text-left p-4 rounded-md border transition-colors ${
                  active
                    ? 'border-accent bg-surface ring-1 ring-accent'
                    : 'border-border bg-surface hover:border-ink-muted'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-serif text-lg font-medium">{item.name}</span>
                  {active && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono uppercase text-accent">
                      <Check className="w-3.5 h-3.5" /> Active
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-ink-muted">{item.description}</p>

                {/* Color Swatch Strip */}
                <div className="mt-4 flex items-center gap-2">
                  {[item.canvas, item.surface, item.sidebar, item.accent].map((hex, i) => (
                    <span
                      key={i}
                      className="h-5 w-8 rounded-sm border border-border"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                  <span className="ml-auto font-mono text-[10px] text-ink-muted">{item.id}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Environment & RBAC Matrix */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 border-t border-border pt-6">
        <div className="rounded-md border border-border bg-surface p-5 space-y-3 text-xs">
          <h2 className="font-serif text-lg font-medium">Session & Endpoint Context</h2>
          <div className="space-y-2">
            <div className="flex justify-between border-b border-border/60 pb-1.5">
              <span className="text-ink-muted">Signed-in User</span>
              <span className="font-medium">{user?.full_name ?? '—'}</span>
            </div>
            <div className="flex justify-between border-b border-border/60 pb-1.5">
              <span className="text-ink-muted">Role</span>
              <span className="font-mono uppercase">{user?.role ?? '—'}</span>
            </div>
            <div className="flex justify-between border-b border-border/60 pb-1.5">
              <span className="text-ink-muted">API Base URL</span>
              <span className="font-mono">{API_BASE_URL}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Data Mode</span>
              <span className="font-mono">{USE_MOCK ? 'Mock Dataset' : 'Live FastAPI + MongoDB'}</span>
            </div>
          </div>
        </div>

        <div className="rounded-md border border-border bg-surface p-5 space-y-3 text-xs">
          <h2 className="font-serif text-lg font-medium">Server-Side Role Matrix</h2>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border text-[11px] font-mono uppercase text-ink-muted">
                <th className="py-1.5">Capability</th>
                <th className="py-1.5">Admin</th>
                <th className="py-1.5">Analyst</th>
                <th className="py-1.5">Viewer</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              <tr>
                <td className="py-2">Overview, Drivers & Stream</td>
                <td className="py-2 font-mono">Yes</td>
                <td className="py-2 font-mono">Yes</td>
                <td className="py-2 font-mono">Yes</td>
              </tr>
              <tr>
                <td className="py-2">What-If /predict Scoring</td>
                <td className="py-2 font-mono">Yes</td>
                <td className="py-2 font-mono">Yes</td>
                <td className="py-2 font-mono text-risk-high">403</td>
              </tr>
              <tr>
                <td className="py-2">Unmasked Customer PII</td>
                <td className="py-2 font-mono">Yes</td>
                <td className="py-2 font-mono">Masked</td>
                <td className="py-2 font-mono">Masked</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
