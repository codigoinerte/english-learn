import daisyui from 'daisyui'

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Space Grotesk"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Fraunces"', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [daisyui],
  daisyui: {
    themes: [
      {
        winter: {
          primary: '#d6fb3d',
          'primary-content': '#101114',
          secondary: '#6c5cf5',
          'secondary-content': '#ffffff',
          accent: '#d9d4fb',
          'accent-content': '#16213e',
          neutral: '#16213e',
          'neutral-content': '#f4f1ea',
          'base-100': '#f4f1ea',
          'base-200': '#e8e3d6',
          'base-300': '#d8d2c0',
          'base-content': '#16213e',
          info: '#6c5cf5',
          success: '#3ba55d',
          warning: '#e0a83e',
          error: '#e0554e',
          '--rounded-box': '1.5rem',
          '--rounded-btn': '0.75rem',
          '--rounded-badge': '999px',
        },
      },
      {
        dark: {
          primary: '#d6fb3d',
          'primary-content': '#101114',
          secondary: '#6c5cf5',
          'secondary-content': '#ffffff',
          accent: '#4c3f91',
          'accent-content': '#f4f1ea',
          neutral: '#16213e',
          'neutral-content': '#f4f1ea',
          'base-100': '#1a1b20',
          'base-200': '#101114',
          'base-300': '#26272e',
          'base-content': '#f4f1ea',
          info: '#6c5cf5',
          success: '#3ba55d',
          warning: '#e0a83e',
          error: '#e0554e',
          '--rounded-box': '1.5rem',
          '--rounded-btn': '0.75rem',
          '--rounded-badge': '999px',
        },
      },
    ],
    darkTheme: 'dark',
    logs: false,
  },
}
