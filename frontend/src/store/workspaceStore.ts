import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeId = 'paper' | 'cool-gray' | 'sand' | 'mist';

export interface WorkspaceTab {
  id: string;
  title: string;
  path: string;
}

export interface SavedFilterView {
  id: string;
  name: string;
  risk_level: string;
  plan: string;
  region: string;
  sort_by: string;
  sort_order: 'asc' | 'desc';
}

interface Notice {
  kind: 'forbidden' | 'rate-limit' | 'info';
  message: string;
}

interface WorkspaceState {
  theme: ThemeId;
  tabs: WorkspaceTab[];
  activeTabId: string;
  splitPath: string | null;
  splitRatio: number;
  customerPanelWidth: number;
  commandPaletteOpen: boolean;
  savedViews: SavedFilterView[];
  notice: Notice | null;
  setTheme: (theme: ThemeId) => void;
  openTab: (tab: WorkspaceTab) => void;
  closeTab: (id: string) => void;
  setActiveTab: (id: string) => void;
  setSplitPath: (path: string | null) => void;
  setSplitRatio: (ratio: number) => void;
  setCustomerPanelWidth: (width: number) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  addSavedView: (view: SavedFilterView) => void;
  removeSavedView: (id: string) => void;
  setNotice: (kind: Notice['kind'], message: string) => void;
  clearNotice: () => void;
}

const DEFAULT_TABS: WorkspaceTab[] = [
  { id: 'overview', title: 'Overview', path: '/' },
  { id: 'customers', title: 'Customers', path: '/customers' },
];

const DEFAULT_VIEWS: SavedFilterView[] = [
  {
    id: 'critical-m2m',
    name: 'Critical Month-to-Month',
    risk_level: 'critical',
    plan: '',
    region: '',
    sort_by: 'churn_probability',
    sort_order: 'desc',
  },
  {
    id: 'high-value-risk',
    name: 'Enterprise & Pro At-Risk',
    risk_level: 'high',
    plan: 'pro,enterprise',
    region: '',
    sort_by: 'monthly_charges',
    sort_order: 'desc',
  },
];

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      theme: 'paper',
      tabs: DEFAULT_TABS,
      activeTabId: 'overview',
      splitPath: null,
      splitRatio: 0.56,
      customerPanelWidth: 420,
      commandPaletteOpen: false,
      savedViews: DEFAULT_VIEWS,
      notice: null,

      setTheme: (theme) => {
        document.documentElement.setAttribute('data-theme', theme);
        set({ theme });
      },

      openTab: (tab) => {
        const existing = get().tabs.find((t) => t.id === tab.id || t.path === tab.path);
        if (existing) {
          set({ activeTabId: existing.id });
          return;
        }
        set((state) => ({
          tabs: [...state.tabs.slice(-6), tab],
          activeTabId: tab.id,
        }));
      },

      closeTab: (id) => {
        const { tabs, activeTabId } = get();
        if (tabs.length <= 1) return;
        const remaining = tabs.filter((t) => t.id !== id);
        const nextActive =
          activeTabId === id ? remaining[remaining.length - 1].id : activeTabId;
        set({ tabs: remaining, activeTabId: nextActive });
      },

      setActiveTab: (id) => set({ activeTabId: id }),
      setSplitPath: (splitPath) => set({ splitPath }),
      setSplitRatio: (splitRatio) =>
        set({ splitRatio: Math.min(0.75, Math.max(0.3, splitRatio)) }),
      setCustomerPanelWidth: (customerPanelWidth) =>
        set({ customerPanelWidth: Math.min(640, Math.max(320, customerPanelWidth)) }),
      setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
      addSavedView: (view) =>
        set((state) => ({ savedViews: [...state.savedViews, view] })),
      removeSavedView: (id) =>
        set((state) => ({ savedViews: state.savedViews.filter((v) => v.id !== id) })),
      setNotice: (kind, message) => set({ notice: { kind, message } }),
      clearNotice: () => set({ notice: null }),
    }),
    {
      name: 'churnscope-workspace-v1',
      partialize: (state) => ({
        theme: state.theme,
        tabs: state.tabs,
        activeTabId: state.activeTabId,
        savedViews: state.savedViews,
        customerPanelWidth: state.customerPanelWidth,
      }),
    },
  ),
);
