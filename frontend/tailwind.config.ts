/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Source Serif 4"', 'Georgia', 'serif'],
        sans: ['"IBM Plex Sans"', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        'surface-alt': 'var(--bg-surface-alt)',
        sidebar: 'var(--bg-sidebar)',
        'sidebar-hover': 'var(--bg-sidebar-hover)',
        ink: 'var(--text-ink)',
        'ink-muted': 'var(--text-muted)',
        'ink-sidebar': 'var(--text-sidebar)',
        border: 'var(--border-hairline)',
        accent: 'var(--accent)',
        'accent-soft': 'var(--accent-soft)',
        'risk-low': 'var(--risk-low)',
        'risk-medium': 'var(--risk-medium)',
        'risk-high': 'var(--risk-high)',
        'risk-critical': 'var(--risk-critical)',
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '5px',
        md: '6px',
        lg: '8px',
      },
    },
  },
  plugins: [],
};
