import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        // ── Premium Teal BI palette ──
        ink: {
          50:  '#f6f8f9',
          100: '#e9eef1',
          200: '#d4dde2',
          300: '#abbac3',
          400: '#73858f',
          500: '#4d5f6a',
          600: '#34454f',
          700: '#22313a',
          800: '#13202a',
          900: '#0a1418',
        },
        teal: {
          50:  '#effaf8',
          100: '#cff2eb',
          200: '#a2e3d6',
          300: '#6dccba',
          400: '#3eb29c',
          500: '#1f9784',          // brand primary
          600: '#0f7a6c',          // brand dark
          700: '#0a5e54',
          800: '#084a44',
          900: '#063b37',
        },
        gold: {
          50:  '#fbf6ec',
          100: '#f3e6c5',
          200: '#e6cf91',
          300: '#d2b35d',
          400: '#b89538',          // muted gold accent
          500: '#9b7c23',
          600: '#7e631c',
        },
        success: { 50: '#ecfdf5', 500: '#10b981', 600: '#059669', 700: '#047857' },
        warn:    { 50: '#fffbeb', 500: '#f59e0b', 600: '#d97706', 700: '#b45309' },
        danger:  { 50: '#fef2f2', 500: '#ef4444', 600: '#dc2626', 700: '#b91c1c' },
        accent:  { 50: '#eff6ff', 500: '#3b82f6', 600: '#2563eb', 700: '#1d4ed8' },
      },
      fontFamily: {
        sans: ['Inter', 'IBM Plex Sans', 'Source Sans 3', 'Segoe UI', 'Roboto', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        // alias used by KPI numbers
        display: ['Inter', 'IBM Plex Sans', 'Segoe UI', 'sans-serif'],
        num: ['"IBM Plex Sans"', 'Inter', 'ui-sans-serif', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(10,20,24,0.04), 0 4px 12px rgba(10,20,24,0.05)',
        cardHover: '0 4px 8px rgba(10,20,24,0.06), 0 10px 24px rgba(10,20,24,0.08)',
      },
      borderRadius: {
        xl2: '14px',
      },
    },
  },
  plugins: [],
};

export default config;
