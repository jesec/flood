import {defineConfig} from '@pandacss/dev';

export default defineConfig({
  // v2 no longer injects the default presets
  presets: ['@pandacss/preset-base', '@pandacss/preset-panda'],

  // Whether to use css reset - disabled since we use SASS reset
  preflight: false,

  // Where to look for your css declarations
  include: ['./client/src/**/*.{js,jsx,ts,tsx}'],

  // Files to exclude
  exclude: [],

  // Useful for theme customization
  theme: {
    extend: {},
  },

  // The output directory for your css system
  outdir: 'client/src/javascript/styled-system',
});
