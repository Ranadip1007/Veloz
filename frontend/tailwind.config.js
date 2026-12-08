const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      screens: { xs: '390px', '3xl': '1800px' },
      colors: {
        bg: v('bg'), surface: v('surface'), raised: v('raised'), line: v('line'),
        ink: v('ink'), muted: v('muted'),
        brand: v('brand'), brand2: v('brand2'), gold: v('gold'),
        // Earthy palette: fixed colours that read the same in light and dark mode.
        sun: '#ffc926', cream: '#f3e8cc', carrot: '#f96015', tomato: '#d52518', forest: '#18542a', kiwi: '#9a8c05',
        accent: '#ffc926', night: '#123f20', ivory: '#f3e8cc',
      },
      fontFamily: {
        sans: ['Manrope', 'system-ui', 'sans-serif'],
        display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
        poster: ['Anton', 'Impact', '"Arial Narrow"', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
      },
      boxShadow: {
        soft: '0 24px 48px -24px rgb(18 63 32 / .35)',
        glow: '0 16px 36px -12px rgb(var(--brand) / .6)',
        block: '5px 5px 0 0 rgb(var(--ink))',
        'block-sm': '3px 3px 0 0 rgb(var(--ink))',
      },
    },
  },
  plugins: [],
};
