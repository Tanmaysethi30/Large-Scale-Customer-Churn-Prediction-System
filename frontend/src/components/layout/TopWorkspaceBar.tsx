import { Columns2, Command, Menu, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useWorkspaceStore } from '../../store/workspaceStore';

const SPLIT_OPTIONS = [
  { label: 'Overview', path: '/' },
  { label: 'Customers', path: '/customers' },
  { label: 'Churn Drivers', path: '/drivers' },
  { label: 'What-If Simulator', path: '/simulator' },
  { label: 'Live Stream', path: '/stream' },
  { label: 'Model Monitor', path: '/model' },
];

export function TopWorkspaceBar({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    tabs,
    closeTab,
    setActiveTab,
    splitPath,
    setSplitPath,
    setCommandPaletteOpen,
    notice,
    clearNotice,
  } = useWorkspaceStore();

  return (
    <header className="no-print border-b border-border bg-surface">
      <div className="flex items-center justify-between gap-3 px-4 h-11">
        {/* Left: Mobile Menu + Tabbed Workspace */}
        <div className="flex items-center gap-2 min-w-0 flex-1 overflow-x-auto">
          <button
            type="button"
            onClick={onOpenMobileNav}
            className="lg:hidden p-1.5 rounded-sm border border-border text-ink-muted hover:text-ink"
            aria-label="Open navigation menu"
          >
            <Menu className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1" role="tablist" aria-label="Workspace tabs">
            {tabs.map((tab) => {
              const isActive = location.pathname === tab.path;
              return (
                <div
                  key={tab.id}
                  className={`group flex items-center gap-1.5 pl-3 pr-2 py-1 text-xs rounded-sm border transition-colors duration-150 shrink-0 ${
                    isActive
                      ? 'bg-canvas border-border text-ink font-medium'
                      : 'bg-transparent border-transparent text-ink-muted hover:text-ink hover:bg-surface-alt/60'
                  }`}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setActiveTab(tab.id);
                      navigate(tab.path);
                    }}
                    className="whitespace-nowrap"
                  >
                    {tab.title}
                  </button>
                  {tabs.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        closeTab(tab.id);
                      }}
                      aria-label={`Close ${tab.title} tab`}
                      className="p-0.5 rounded-sm opacity-50 hover:opacity-100"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Split Compare + Command Palette */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setSplitPath(splitPath ? null : location.pathname === '/drivers' ? '/simulator' : '/drivers')
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-sm border transition-colors ${
                splitPath
                  ? 'bg-accent text-white border-accent'
                  : 'bg-surface border-border text-ink-muted hover:text-ink'
              }`}
              title="Toggle Split Compare View"
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>{splitPath ? 'Close Split' : 'Split Compare'}</span>
            </button>

            {splitPath && (
              <select
                value={splitPath}
                onChange={(e) => setSplitPath(e.target.value)}
                aria-label="Split compare pane route"
                className="px-2 py-1 text-xs rounded-sm border border-border bg-canvas text-ink"
              >
                {SPLIT_OPTIONS.map((opt) => (
                  <option key={opt.path} value={opt.path}>
                    Compare: {opt.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="inline-flex items-center gap-2 px-2.5 py-1 text-xs rounded-sm border border-border bg-canvas text-ink-muted hover:text-ink transition-colors"
            aria-label="Open command palette"
          >
            <Command className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Jump</span>
            <kbd className="font-mono text-[10px] px-1 py-0.2 bg-surface border border-border rounded-sm">
              Ctrl K
            </kbd>
          </button>
        </div>
      </div>

      {/* Centralized 403 / 429 Notice Bar */}
      {notice && (
        <div
          role="alert"
          className="flex items-center justify-between px-4 py-2 text-xs border-t border-border"
          style={{
            backgroundColor:
              notice.kind === 'forbidden' ? 'var(--risk-high-bg)' : 'var(--risk-medium-bg)',
            color: notice.kind === 'forbidden' ? 'var(--risk-high)' : 'var(--risk-medium)',
          }}
        >
          <span>{notice.message}</span>
          <button
            type="button"
            onClick={clearNotice}
            className="underline font-medium ml-4"
          >
            Dismiss
          </button>
        </div>
      )}
    </header>
  );
}
