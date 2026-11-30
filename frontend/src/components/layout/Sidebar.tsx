import {
  Activity,
  BarChart3,
  FileText,
  Gauge,
  LayoutDashboard,
  LogOut,
  Radio,
  Settings,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', path: '/', icon: LayoutDashboard },
  { id: 'customers', label: 'Customers', path: '/customers', icon: Users },
  { id: 'drivers', label: 'Churn Drivers', path: '/drivers', icon: BarChart3 },
  { id: 'simulator', label: 'What-If Simulator', path: '/simulator', icon: SlidersHorizontal },
  { id: 'stream', label: 'Live Stream', path: '/stream', icon: Radio },
  { id: 'model', label: 'Model Monitor', path: '/model', icon: Gauge },
  { id: 'reports', label: 'Reports', path: '/reports', icon: FileText },
  { id: 'settings', label: 'Settings', path: '/settings', icon: Settings },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const openTab = useWorkspaceStore((s) => s.openTab);
  const theme = useWorkspaceStore((s) => s.theme);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const handleLogout = async () => {
    await api.logout();
    queryClient.clear();
    setUser(null);
    navigate('/login');
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderColor: 'var(--border-dark)',
          color: 'var(--text-sidebar)',
        }}
        aria-label="Primary navigation"
      >
        {/* Brand Masthead */}
        <div
          className="flex items-center justify-between px-5 py-5 border-b"
          style={{ borderColor: 'var(--border-dark)' }}
        >
          <div className="flex items-center gap-2.5">
            <Activity className="w-4 h-4 shrink-0" style={{ color: 'var(--text-sidebar)' }} />
            <div>
              <div className="font-serif text-lg font-medium leading-none tracking-tight">
                ChurnScope
              </div>
              <div
                className="mt-1 text-[10px] font-mono uppercase tracking-widest"
                style={{ color: 'var(--text-sidebar-muted)' }}
              >
                Retention Telemetry
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1 rounded-sm opacity-75 hover:opacity-100"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.id}
                to={item.path}
                end={item.path === '/'}
                onClick={() => {
                  openTab({ id: item.id, title: item.label, path: item.path });
                  onCloseMobile();
                }}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 text-[13px] rounded-sm transition-colors duration-150 ${
                    isActive
                      ? 'font-medium bg-white/10 text-white'
                      : 'opacity-80 hover:opacity-100 hover:bg-white/5'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Session & Theme Footer */}
        <div
          className="p-4 border-t text-xs space-y-3"
          style={{ borderColor: 'var(--border-dark)' }}
        >
          <div className="flex items-center justify-between text-[11px] font-mono" style={{ color: 'var(--text-sidebar-muted)' }}>
            <span>THEME</span>
            <span className="uppercase">{theme}</span>
          </div>

          {user && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-dark)' }}>
              <div className="min-w-0">
                <div className="truncate font-medium text-[12px]">{user.full_name}</div>
                <div
                  className="truncate text-[11px] font-mono uppercase"
                  style={{ color: 'var(--text-sidebar-muted)' }}
                >
                  {user.role}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="p-1.5 rounded-sm hover:bg-white/10 opacity-80 hover:opacity-100 transition-colors"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
