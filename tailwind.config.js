/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#ECFDF3', 100: '#D3F8E2', 200: '#A7F0C6', 300: '#6BE3A2',
          400: '#2FD07D', 500: '#0FB863', 600: '#079650', 700: '#077842',
          800: '#095F37', 900: '#094E2F', 950: '#032B19',
        },
        lime: { DEFAULT: '#C8F542', soft: '#EEFCC4' },
        ink: { DEFAULT: '#0A1510', 2: '#1F2A24', 3: '#4A5650', 4: '#7A857F' },
        line: '#E7ECE9',
        mist: '#F6F8F7',
        night: { DEFAULT: '#030D08', 2: '#071710', 3: '#0C2219', line: 'rgba(255,255,255,0.08)' },
      },
      fontFamily: {
        sans: ['Satoshi', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(10,21,16,.04), 0 8px 24px -12px rgba(10,21,16,.10)',
        lift: '0 2px 4px rgba(10,21,16,.04), 0 24px 48px -20px rgba(10,21,16,.22)',
        glow: '0 10px 30px -10px rgba(15,184,99,.55)',
      },
      keyframes: {
        marquee: { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-50%)' } },
        floaty: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
        pulseDot: { '0%': { boxShadow: '0 0 0 0 rgba(15,184,99,.5)' }, '100%': { boxShadow: '0 0 0 10px rgba(15,184,99,0)' } },
      },
      animation: {
        marquee: 'marquee 40s linear infinite',
        'marquee-fast': 'marquee 28s linear infinite',
        floaty: 'floaty 6s ease-in-out infinite',
        pulseDot: 'pulseDot 1.6s ease-out infinite',
      },
    },
  },
  plugins: [],
}
