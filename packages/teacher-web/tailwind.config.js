/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // ─── Brand accent ────────────────────────────────────────────
        lumi: {
          50:  '#FFF7ED',
          100: '#FFEDD5',
          200: '#FED7AA',
          300: '#FDBA74',
          400: '#FB923C',
          500: '#F97316',
          600: '#EA580C',
          700: '#C2410C',
          800: '#9A3412',
          900: '#7C2D12',
        },
        // ─── Semantic surfaces (warmer than pure gray) ───────────────
        surface: {
          DEFAULT: '#FFFFFF',
          subtle:  '#FAFAF9',
          muted:   '#F5F5F4',
          inverted:'#0C0A09',
        },
        // ─── Ink (text) ──────────────────────────────────────────────
        ink: {
          DEFAULT: '#0C0A09',
          primary: '#1C1917',
          secondary: '#44403C',
          muted:   '#78716C',
          subtle:  '#A8A29E',
          inverted:'#FAFAF9',
        },
        // ─── Border ──────────────────────────────────────────────────
        line: {
          DEFAULT: '#E7E5E4',
          subtle:  '#F5F5F4',
          strong:  '#D6D3D1',
        },
        // ─── State ───────────────────────────────────────────────────
        success: { 50: '#ECFDF5', 500: '#10B981', 600: '#059669', 700: '#047857' },
        warning: { 50: '#FFFBEB', 500: '#F59E0B', 600: '#D97706', 700: '#B45309' },
        danger:  { 50: '#FEF2F2', 500: '#EF4444', 600: '#DC2626', 700: '#B91C1C' },
        info:    { 50: '#EFF6FF', 500: '#3B82F6', 600: '#2563EB', 700: '#1D4ED8' },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      fontSize: {
        // tightened line-heights for a more enterprise rhythm
        xs:   ['12px', { lineHeight: '16px' }],
        sm:   ['13px', { lineHeight: '20px' }],
        base: ['14px', { lineHeight: '22px' }],
        md:   ['15px', { lineHeight: '24px' }],
        lg:   ['17px', { lineHeight: '26px' }],
        xl:   ['20px', { lineHeight: '28px' }],
        '2xl':['24px', { lineHeight: '32px' }],
        '3xl':['30px', { lineHeight: '36px' }],
        '4xl':['36px', { lineHeight: '40px' }],
        '5xl':['48px', { lineHeight: '1.1'  }],
      },
      borderRadius: {
        sm:  '6px',
        DEFAULT: '8px',
        md:  '10px',
        lg:  '12px',
        xl:  '16px',
        '2xl': '20px',
      },
      boxShadow: {
        // realistic elevation, not claymorphism
        xs:        '0 1px 1px 0 rgb(0 0 0 / 0.04)',
        card:      '0 1px 2px 0 rgb(0 0 0 / 0.04), 0 1px 3px 0 rgb(0 0 0 / 0.06)',
        elevated:  '0 4px 6px -1px rgb(0 0 0 / 0.05), 0 2px 4px -2px rgb(0 0 0 / 0.05)',
        overlay:   '0 20px 25px -5px rgb(0 0 0 / 0.10), 0 8px 10px -6px rgb(0 0 0 / 0.06)',
        focus:     '0 0 0 3px rgb(249 115 22 / 0.30)',
      },
      transitionTimingFunction: {
        DEFAULT: 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
      transitionDuration: {
        DEFAULT: '150ms',
      },
      zIndex: {
        nav:     '10',
        sticky:  '20',
        dropdown:'30',
        overlay: '40',
        modal:   '50',
        toast:   '60',
      },
    },
  },
  plugins: [],
};
