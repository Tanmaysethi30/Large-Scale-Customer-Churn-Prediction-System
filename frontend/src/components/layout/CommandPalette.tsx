import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Columns2, Palette, Search, X } from 'lucide-react';
import { useWorkspaceStore, type ThemeId } from '../../store/workspaceStore';

interface PaletteAction {
  id: string;
  group: string;
  label: string;
  hint: string;
  run: () => void;
}

export function CommandPalette() {
  const navigate = useNavigate();
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    openTab,
    setTheme,
    setSplitPath,
    splitPath,
  } = useWorkspaceStore();
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if (e.key === 'Escape' && commandPaletteOpen) {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  const actions = useMemo<PaletteAction[]>(() => {
    const go = (id: string, title: string, path: string) => () => {
      openTab({ id, title, path });
      navigate(path);
      setCommandPaletteOpen(false);
    };
    const switchTheme = (theme: ThemeId) => () => {
      setTheme(theme);
      setCommandPaletteOpen(false);
    };

    const base: PaletteAction[] = [
      { id: 'nav-overview', group: 'Navigate', label: 'Overview Dashboard', hint: 'KPIs & 12-month trend', run: go('overview', 'Overview', '/') },
      { id: 'nav-customers', group: 'Navigate', label: 'Customer Directory', hint: 'Server-side table & 360 profile', run: go('customers', 'Customers', '/customers') },
      { id: 'nav-drivers', group: 'Navigate', label: 'Churn Drivers', hint: 'Feature importance & segments', run: go('drivers', 'Churn Drivers', '/drivers') },
      { id: 'nav-sim', group: 'Navigate', label: 'What-If Simulator', hint: 'Live /predict scoring', run: go('simulator', 'What-If Simulator', '/simulator') },
      { id: 'nav-stream', group: 'Navigate', label: 'Live Stream', hint: 'Real-time SSE telemetry', run: go('stream', 'Live Stream', '/stream') },
      { id: 'nav-model', group: 'Navigate', label: 'Model Monitor', hint: 'AUC, confusion matrix & versions', run: go('model', 'Model Monitor', '/model') },
      { id: 'nav-reports', group: 'Navigate', label: 'Reports & Export', hint: 'CSV & print PDF exports', run: go('reports', 'Reports', '/reports') },
      { id: 'nav-settings', group: 'Navigate', label: 'Workspace Settings', hint: 'Themes & RBAC matrix', run: go('settings', 'Settings', '/settings') },
      {
        id: 'split-toggle',
        group: 'Workspace',
        label: splitPath ? 'Close Split Compare View' : 'Open Split Compare View',
        hint: 'Side-by-side analysis',
        run: () => {
          setSplitPath(splitPath ? null : '/drivers');
          setCommandPaletteOpen(false);
        },
      },
      { id: 'theme-paper', group: 'Theme', label: 'Theme: Paper (Warm Off-White)', hint: 'Default editorial theme', run: switchTheme('paper') },
      { id: 'theme-gray', group: 'Theme', label: 'Theme: Cool Gray', hint: 'Slate sidebar & ink blue', run: switchTheme('cool-gray') },
      { id: 'theme-sand', group: 'Theme', label: 'Theme: Sand', hint: 'Beige paper & burnt orange', run: switchTheme('sand') },
      { id: 'theme-mist', group: 'Theme', label: 'Theme: Mist', hint: 'Green-gray & botanical pine', run: switchTheme('mist') },
    ];

    const trimmed = query.trim().toUpperCase();
    if (trimmed.startsWith('CUST-')) {
      base.unshift({
        id: `jump-${trimmed}`,
        group: 'Customer Lookup',
        label: `Inspect ${trimmed}`,
        hint: 'Open in Customer 360',
        run: () => {
          openTab({ id: 'customers', title: 'Customers', path: '/customers' });
          navigate(`/customers?inspect=${encodeURIComponent(trimmed)}`);
          setCommandPaletteOpen(false);
        },
      });
    }
    return base;
  }, [navigate, openTab, query, setCommandPaletteOpen, setSplitPath, setTheme, splitPath]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q) ||
        a.hint.toLowerCase().includes(q),
    );
  }, [actions, query]);

  if (!commandPaletteOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/35"
      onClick={() => setCommandPaletteOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-full max-w-lg rounded-md border border-border bg-surface overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-3.5 py-3 border-b border-border">
          <Search className="w-4 h-4 text-ink-muted shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page, switch theme, or type CUST-000001..."
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            className="p-1 text-ink-muted hover:text-ink"
            aria-label="Close command palette"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-border/60">
          {filtered.length === 0 ? (
            <div className="px-4 py-6 text-xs text-ink-muted text-center">
              No matching command. Try typing a page name, theme, or customer ID.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.run}
                className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-surface-alt/70 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {item.group === 'Theme' ? (
                    <Palette className="w-3.5 h-3.5 text-accent shrink-0" />
                  ) : item.group === 'Workspace' ? (
                    <Columns2 className="w-3.5 h-3.5 text-accent shrink-0" />
                  ) : (
                    <ArrowRight className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-ink truncate">{item.label}</div>
                    <div className="text-[11px] text-ink-muted truncate">{item.hint}</div>
                  </div>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted ml-3 shrink-0">
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
