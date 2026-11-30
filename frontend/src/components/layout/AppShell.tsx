import { useEffect, useRef, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopWorkspaceBar } from './TopWorkspaceBar';
import { CommandPalette } from './CommandPalette';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { OverviewPage } from '../../pages/OverviewPage';
import { DriversPage } from '../../pages/DriversPage';
import { SimulatorPage } from '../../pages/SimulatorPage';
import { StreamPage } from '../../pages/StreamPage';
import { ModelMonitorPage } from '../../pages/ModelMonitorPage';
import { CustomersPage } from '../../pages/CustomersPage';

function SplitTargetView({ path }: { path: string }) {
  switch (path) {
    case '/':
      return <OverviewPage compact />;
    case '/customers':
      return <CustomersPage compact />;
    case '/drivers':
      return <DriversPage />;
    case '/simulator':
      return <SimulatorPage />;
    case '/stream':
      return <StreamPage />;
    case '/model':
      return <ModelMonitorPage />;
    default:
      return <DriversPage />;
  }
}

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const splitPath = useWorkspaceStore((s) => s.splitPath);
  const splitRatio = useWorkspaceStore((s) => s.splitRatio);
  const setSplitRatio = useWorkspaceStore((s) => s.setSplitRatio);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
    return () => clearTimeout(t);
  }, [splitPath, splitRatio]);

  const startResize = () => {
    const onMove = (e: MouseEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const ratio = (e.clientX - rect.left) / rect.width;
      setSplitRatio(ratio);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-canvas text-ink">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <TopWorkspaceBar onOpenMobileNav={() => setMobileOpen(true)} />
        <div ref={containerRef} className="flex flex-1 min-h-0 overflow-hidden">
          <main
            className="overflow-y-auto px-5 py-6 md:px-8"
            style={{ width: splitPath ? `${splitRatio * 100}%` : '100%' }}
          >
            <div className="mx-auto max-w-6xl">
              <Outlet />
            </div>
          </main>

          {splitPath && (
            <>
              <div
                onMouseDown={startResize}
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize split panels"
                className="hidden md:flex w-1.5 cursor-col-resize items-center justify-center bg-border/60 hover:bg-accent/50 transition-colors"
              />
              <aside
                className="hidden md:block overflow-y-auto border-l border-border bg-surface/60 px-5 py-6"
                style={{ width: `${(1 - splitRatio) * 100}%` }}
              >
                <div className="mb-3 pb-2 border-b border-border flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                    Split Compare View · {splitPath}
                  </span>
                </div>
                <SplitTargetView path={splitPath} />
              </aside>
            </>
          )}
        </div>
      </div>
      <CommandPalette />
    </div>
  );
}
