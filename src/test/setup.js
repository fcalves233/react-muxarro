import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'

// The PDF viewer pulls in pdf.js, which needs browser APIs jsdom lacks.
vi.mock('react-pdf', () => ({
  Document: () => null,
  Page: () => null,
  pdfjs: { GlobalWorkerOptions: {} },
}))

beforeEach(() => {
  localStorage.clear()
  // jsdom reports en-US; most visitors are Portuguese. Override with
  // vi.spyOn(navigator, 'language', 'get') to test the browser default.
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('pt-PT')
  // Any request a test did not mock fails loudly instead of reaching the network.
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    throw new Error(`Unexpected network request to ${url}. Use mockApi() from src/test/mockApi.js.`)
  }))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
