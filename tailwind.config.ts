import type { Config } from 'tailwindcss';
export default {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: { extend: { colors: { brand: { 500: '#6366f1', 600: '#4f46e5' } } } },
  plugins: [],
} satisfies Config;
