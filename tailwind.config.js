/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#FDF6E9',
        'cream-deep': '#F5E9D3',
        ink: '#4A3B32',
        'ink-soft': '#7D6A5C',
        night: '#1D2947',
        'night-deep': '#131B32',
      },
      fontFamily: {
        display: ['"Fredoka"', '"Nunito"', 'ui-rounded', 'system-ui', 'sans-serif'],
        body: ['"Nunito"', '"Fredoka"', 'ui-rounded', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 10px 25px -5px rgba(102, 76, 52, 0.14), 0 4px 10px -4px rgba(102, 76, 52, 0.08)',
        'card-lg': '0 18px 36px -8px rgba(102, 76, 52, 0.18), 0 6px 14px -6px rgba(102, 76, 52, 0.1)',
        'toy-btn': '0 8px 0 rgba(74, 59, 50, 0.16), 0 12px 20px rgba(74, 59, 50, 0.12)',
      },
    },
  },
  plugins: [],
};
