import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { copy } from '../i18n/copy.jsx'
import { apiError, mockApi, storeSession } from '../test/mockApi.js'
import { renderApp } from '../test/renderApp.jsx'

const pt = copy.pt
const en = copy.en

describe('subscribe page (bug #5)', () => {
  const fillAndSubmit = async (email) => {
    await userEvent.type(screen.getByLabelText(pt.newsletterPages.emailLabel), email)
    await userEvent.click(screen.getByRole('button', { name: pt.newsletterPages.subscribeButton }))
  }

  it('confirms only after the server accepts', async () => {
    const api = mockApi({ subscribe: () => ({ status: 'success' }) })
    renderApp('/newsletter-subscribe')
    await fillAndSubmit('a@example.org')

    expect(await screen.findByText(pt.newsletterPages.subscribeSent)).toBeInTheDocument()
    expect(api.calls).toEqual([{ action: 'subscribe', email: 'a@example.org' }])
  })

  it('shows the server refusal instead of "sent"', async () => {
    mockApi({ subscribe: () => apiError('rate-limited') })
    renderApp('/newsletter-subscribe')
    await fillAndSubmit('a@example.org')

    expect(await screen.findByRole('alert')).toHaveTextContent(pt.errors['rate-limited'])
    expect(screen.queryByText(pt.newsletterPages.subscribeSent)).not.toBeInTheDocument()
  })
})

describe('broadcast page (bugs #4, #5, #8)', () => {
  const fill = async (subject) => {
    await userEvent.type(screen.getByLabelText(pt.newsletterPages.subjectLabel), subject)
    await userEvent.type(screen.getByLabelText(pt.newsletterPages.bodyLabel), 'Corpo')
  }
  const submit = () => userEvent.click(screen.getByRole('button', { name: pt.newsletterPages.broadcastButton }))

  it('does not treat "Contestação" in the subject as a test send', async () => {
    storeSession({ role: 'admin', token: 'admin-token' })
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const api = mockApi({ broadcast: () => ({ status: 'success', sent: 90, recipients: 240 }) })
    renderApp('/newsletter-broadcast')

    await fill('Contestação')
    await submit()

    expect(await screen.findByText(pt.newsletterPages.broadcastSent(90, 240))).toBeInTheDocument()
    expect(confirm).toHaveBeenCalledWith(pt.newsletterPages.confirmBroadcast)
    expect(api.calls).toEqual([{ action: 'broadcast', subject: 'Contestação', body: 'Corpo', isTest: false, token: 'admin-token' }])
  })

  it('sends nothing when the send to everyone is not confirmed', async () => {
    storeSession({ role: 'admin' })
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const api = mockApi({})
    renderApp('/newsletter-broadcast')

    await fill('Notícias')
    await submit()

    expect(api.calls).toEqual([])
  })

  it('sends a test only when the checkbox is ticked, without asking', async () => {
    storeSession({ role: 'admin' })
    const confirm = vi.spyOn(window, 'confirm')
    const api = mockApi({ broadcast: () => ({ status: 'success', sent: 2, recipients: 2 }) })
    renderApp('/newsletter-broadcast')

    await fill('Notícias')
    await userEvent.click(screen.getByLabelText(pt.newsletterPages.testLabel))
    await submit()

    expect(await screen.findByText(pt.newsletterPages.broadcastSent(2, 2))).toBeInTheDocument()
    expect(confirm).not.toHaveBeenCalled()
    expect(api.calls[0].isTest).toBe(true)
  })

  it('shows broadcast-active from the server', async () => {
    storeSession({ role: 'admin' })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    mockApi({ broadcast: () => apiError('broadcast-active') })
    renderApp('/newsletter-broadcast')

    await fill('Notícias')
    await submit()

    expect(await screen.findByRole('alert')).toHaveTextContent(pt.errors['broadcast-active'])
  })

  it('falls back to a plain message when the reply has no counts (old backend)', () => {
    expect(pt.newsletterPages.broadcastSent(undefined, undefined)).toBe('Newsletter enviada.')
    expect(en.newsletterPages.broadcastSent(undefined, undefined)).toBe('Newsletter sent.')
  })
})

describe('unsubscribe page (bug #3)', () => {
  it('changes nothing until the button is pressed', async () => {
    const api = mockApi({ unsubscribe: () => ({ status: 'success' }) })
    renderApp('/unsubscribe?token=abc')

    expect(api.calls).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: pt.unsubscribePage.button }))

    expect(await screen.findByText(pt.unsubscribePage.done)).toBeInTheDocument()
    expect(api.calls).toEqual([{ action: 'unsubscribe', unsubscribeToken: 'abc' }])
  })

  it('shows an invalid token as a translated error and keeps the button', async () => {
    mockApi({ unsubscribe: () => apiError('unsubscribe-invalid') })
    renderApp('/unsubscribe?token=bad')

    await userEvent.click(screen.getByRole('button', { name: pt.unsubscribePage.button }))

    expect(await screen.findByRole('alert')).toHaveTextContent(pt.errors['unsubscribe-invalid'])
    expect(screen.getByRole('button', { name: pt.unsubscribePage.button })).toBeInTheDocument()
  })

  it('explains a link without a token and offers no button', () => {
    renderApp('/unsubscribe')
    expect(screen.getByRole('alert')).toHaveTextContent(pt.unsubscribePage.missingToken)
    expect(screen.queryByRole('button', { name: pt.unsubscribePage.button })).not.toBeInTheDocument()
  })

  it('switches to English', async () => {
    renderApp('/unsubscribe?token=abc')
    await userEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(screen.getByRole('button', { name: en.unsubscribePage.button })).toBeInTheDocument()
  })
})

describe('share button (bug #12)', () => {
  afterEach(() => {
    delete navigator.share
    delete navigator.clipboard
  })

  it('shows the link to copy by hand when the clipboard fails', async () => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(() => Promise.reject(new Error('denied'))) },
      configurable: true,
    })
    renderApp('/')

    await userEvent.click(screen.getByRole('button', { name: pt.share }))

    expect(await screen.findByLabelText(pt.copyFallback)).toHaveValue(window.location.href)
  })

  it('says "copied" when the clipboard works', async () => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
    const writeText = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    renderApp('/')

    await userEvent.click(screen.getByRole('button', { name: pt.share }))

    expect(await screen.findByRole('button', { name: pt.copied })).toBeInTheDocument()
    expect(writeText).toHaveBeenCalledWith(window.location.href)
    expect(screen.queryByLabelText(pt.copyFallback)).not.toBeInTheDocument()
  })
})
