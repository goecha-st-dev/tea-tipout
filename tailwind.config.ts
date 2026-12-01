import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';


export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],


  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#0c786c',
          heading: '#ffffff',
        },
      },


      fontFamily: {
        heading: ['Inter', 'sans-serif'],
      },


      fontSize: {
        'page-heading': [
          'clamp(2rem, 5vw, 4rem)',
          {
            lineHeight: '1.1',
            letterSpacing: '-0.025em',
          },
        ],
      },
    },
  },


  plugins: [
    plugin(({ addComponents, theme }) => {
      addComponents({
        '.page-heading': {
          color: theme('colors.brand.heading'),
          fontFamily: String(theme('fontFamily.heading')),
          fontSize: theme('fontSize.page-heading.0'),
          lineHeight: theme('fontSize.page-heading.1.lineHeight'),
          letterSpacing: theme('fontSize.page-heading.1.letterSpacing'),
          fontWeight: '700',
          textAlign: 'center',
          margin: '0',
        },
      });
    }),
  ],
} satisfies Config;
