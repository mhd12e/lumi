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
        // ─── Semantic surfaces — warmer than teacher portal ──────────
        surface: {
          DEFAULT: '#FFFFFF',
          subtle:  '#FFFBF5',  // signature warm cream
          muted:   '#FFF7ED',
          inverted:'#1C1917',
        },
        ink: {
          DEFAULT: '#1C1917',
          primary: '#1C1917',
          secondary: '#44403C',
          muted:   '#78716C',
          subtle:  '#A8A29E',
          inverted:'#FFFBF5',
        },
        line: {
          DEFAULT: '#F5E8D7',  // warm border to match cream surface
          subtle:  '#FBF1E1',
          strong:  '#EAD9BC',
        },
        success: { 50: '#ECFDF5', 500: '#10B981', 600: '#059669', 700: '#047857' },
        warning: { 50: '#FFFBEB', 500: '#F59E0B', 600: '#D97706', 700: '#B45309' },
        danger:  { 50: '#FEF2F2', 500: '#EF4444', 600: '#DC2626', 700: '#B91C1C' },
        info:    { 50: '#EFF6FF', 500: '#3B82F6', 600: '#2563EB', 700: '#1D4ED8' },
      },
      fontFamily: {
        // Nunito is friendlier for kids; Inter as fallback for UI chrome
        sans: ['Nunito', 'Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
      },
      fontSize: {
        // Slightly larger base for kid readability
        xs:   ['12px', { lineHeight: '18px' }],
        sm:   ['14px', { lineHeight: '20px' }],
        base: ['15px', { lineHeight: '24px' }],
        md:   ['16px', { lineHeight: '26px' }],
        lg:   ['18px', { lineHeight: '28px' }],
        xl:   ['22px', { lineHeight: '30px' }],
        '2xl':['26px', { lineHeight: '34px' }],
        '3xl':['32px', { lineHeight: '38px' }],
        '4xl':['40px', { lineHeight: '44px' }],
      },
      borderRadius: {
        sm:  '8px',
        DEFAULT: '10px',
        md:  '12px',
        lg:  '14px',
        xl:  '18px',
        '2xl': '22px',
      },
      boxShadow: {
        xs:        '0 1px 2px 0 rgb(122 73 13 / 0.05)',
        card:      '0 1px 3px 0 rgb(122 73 13 / 0.06), 0 1px 2px 0 rgb(122 73 13 / 0.04)',
        elevated:  '0 6px 12px -2px rgb(122 73 13 / 0.10), 0 2px 4px -1px rgb(122 73 13 / 0.06)',
        overlay:   '0 24px 32px -8px rgb(122 73 13 / 0.18), 0 8px 12px -4px rgb(122 73 13 / 0.10)',
        focus:     '0 0 0 4px rgb(249 115 22 / 0.32)',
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
        popover: '30',
        overlay: '40',
        modal:   '50',
        toast:   '60',
      },
    },
  },
  plugins: [],
};
