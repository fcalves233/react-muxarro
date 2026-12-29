import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { githubPages } from './scripts/github-pages.mjs'
import { pagePaths } from './src/routes.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), githubPages(pagePaths)],
  base: '/',
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'frontend',
          include: ['src/**/*.test.{js,jsx}'],
          environment: 'jsdom',
          setupFiles: ['src/test/setup.js'],
          // A fixed URL so tests never depend on a local .env file. fetch is
          // stubbed in every test; an unmocked call fails (see setup.js).
          env: { VITE_NEWSLETTER_SCRIPT_URL: 'https://api.test/exec' },
        },
      },
      {
        test: {
          name: 'apps-script',
          include: ['tests/apps-script/**/*.test.js'],
          environment: 'node',
        },
      },
    ],
  },
})
