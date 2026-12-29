import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { copy } from '../i18n/copy.jsx'
import { renderApp } from '../test/renderApp.jsx'

const { pt } = copy

// Stands in for pdf.js: a button per document, so a test decides when it "loads".
vi.mock('react-pdf', () => ({
  Document: ({ file, onLoadSuccess, onLoadError, children }) => (
    <div data-testid="document" data-bytes={file.data.join()}>
      <button type="button" onClick={() => onLoadSuccess({ numPages: 3 })}>load 3 pages</button>
      <button type="button" onClick={() => onLoadError(new Error('broken'))}>fail</button>
      {children}
    </div>
  ),
  Page: ({ pageNumber }) => <p>page {pageNumber}</p>,
  pdfjs: { GlobalWorkerOptions: {} },
}))

const jsonpScript = () => document.head.querySelector('script[src*="presentationPdf"]')
const callbackName = (script) => new URL(script.src).searchParams.get('callback')
const reply = (result) => act(() => window[callbackName(jsonpScript())](result))

describe('presentation viewer', () => {
  afterEach(() => vi.spyOn(console, 'error').mockRestore())

  it('shows the PDF and moves between pages', async () => {
    renderApp('/learn-more')
    expect(screen.getByText(pt.presentationLoading)).toBeInTheDocument()

    reply({ data: window.btoa('PDF') })
    expect(await screen.findByTestId('document')).toHaveAttribute('data-bytes', '80,68,70')
    await userEvent.click(screen.getByRole('button', { name: 'load 3 pages' }))

    expect(screen.queryByText(pt.presentationLoading)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: pt.presentationPrevious })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: pt.presentationNext }))
    expect(screen.getByText('page 2')).toBeInTheDocument()
  })

  it('goes back to page 1 when the document changes', async () => {
    renderApp('/learn-more')
    reply({ data: window.btoa('PDF') })
    await userEvent.click(await screen.findByRole('button', { name: 'load 3 pages' }))
    await userEvent.click(screen.getByRole('button', { name: pt.presentationNext }))
    expect(screen.getByText('page 2')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'load 3 pages' }))
    expect(screen.getByText('page 1')).toBeInTheDocument()
  })

  it.each([
    ['the server reports an error', () => reply({ error: 'Unable to load presentation PDF.' })],
    ['the reply is not Base64', () => reply({ data: '%%%' })],
    ['the request fails', () => fireEvent.error(jsonpScript())],
    ['the script loads without calling back', () => fireEvent.load(jsonpScript())],
  ])('offers the Drive page when %s', (_, fail) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    renderApp('/learn-more')
    fail()
    expect(screen.getByRole('alert')).toHaveTextContent(pt.presentationError)
    expect(screen.getByRole('link', { name: pt.presentationFallback })).toHaveAttribute('href', '/presentation')
  })

  it('offers the Drive page after 10 seconds of loading', () => {
    vi.useFakeTimers()
    renderApp('/learn-more')
    expect(screen.queryByText(pt.presentationSlow)).not.toBeInTheDocument()
    act(() => vi.advanceTimersByTime(10_000))
    expect(screen.getByText(pt.presentationSlow)).toBeInTheDocument()
  })

  it('ignores a reply that arrives after leaving the page', () => {
    const { unmount } = renderApp('/learn-more')
    const name = callbackName(jsonpScript())
    unmount()
    expect(jsonpScript()).toBeNull()
    window[name]({ data: window.btoa('PDF') })
    expect(window[name]).toBeUndefined()
  })
})
