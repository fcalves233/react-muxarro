import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { copy } from './copy.jsx'
import { LANGUAGE_KEY } from './useLanguage.js'
import { renderApp } from '../test/renderApp.jsx'

const { pt, en } = copy

describe('site language', () => {
  it('keeps English when moving to another page', async () => {
    renderApp('/')
    await userEvent.click(screen.getByRole('button', { name: 'EN' }))
    await userEvent.click(screen.getByRole('link', { name: en.newsletter }))

    expect(screen.getByRole('button', { name: en.newsletterPages.subscribeButton })).toBeInTheDocument()
  })

  it('remembers the choice on the next visit', async () => {
    const first = renderApp('/newsletter-subscribe')
    await userEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(localStorage.getItem(LANGUAGE_KEY)).toBe('en')
    first.unmount()

    renderApp('/unsubscribe?token=abc')
    expect(screen.getByRole('button', { name: en.unsubscribePage.button })).toBeInTheDocument()
  })

  it('starts in English for an English browser', () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB')
    renderApp('/unsubscribe?token=abc')
    expect(screen.getByRole('button', { name: en.unsubscribePage.button })).toBeInTheDocument()
  })

  it('starts in Portuguese for any other browser language', () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR')
    renderApp('/unsubscribe?token=abc')
    expect(screen.getByRole('button', { name: pt.unsubscribePage.button })).toBeInTheDocument()
  })

  it('ignores an unknown saved value', () => {
    localStorage.setItem(LANGUAGE_KEY, 'de')
    renderApp('/unsubscribe?token=abc')
    expect(screen.getByRole('button', { name: pt.unsubscribePage.button })).toBeInTheDocument()
  })

  it('sets <html lang>, the title and the description, and follows the switch', async () => {
    // index.html has this tag; the test document does not.
    const meta = document.createElement('meta')
    meta.name = 'description'
    document.head.appendChild(meta)
    renderApp('/learn-more')

    expect(document.documentElement.lang).toBe('pt-PT')
    expect(document.title).toBe(`${pt.learnMore} | ${pt.shareTitle}`)
    expect(meta.content).toBe(pt.presentationIntro)

    await userEvent.click(screen.getByRole('button', { name: 'EN' }))

    expect(document.documentElement.lang).toBe('en')
    expect(document.title).toBe(`${en.learnMore} | ${en.shareTitle}`)
    expect(meta.content).toBe(en.presentationIntro)
    meta.remove()
  })
})
