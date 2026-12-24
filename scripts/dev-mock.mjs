/**
 * `npm run dev:mock`: the Vite dev server with the mock API from
 * scripts/mock-api.mjs instead of the real Apps Script backend.
 * `--mode mock` loads .env.mock, which points VITE_NEWSLETTER_SCRIPT_URL at
 * the mock and takes priority over .env.local.
 */
import { createServer } from 'vite'
import { startMockApi } from './mock-api.mjs'

await startMockApi(5199)
console.log('[mock-api] listening on http://localhost:5199/')

const vite = await createServer({ mode: 'mock' })
await vite.listen()
vite.printUrls()
