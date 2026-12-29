import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { copy } from './i18n/copy.jsx'
import { pagePaths } from './routes.js'
import { mockApi, storeSession } from './test/mockApi.js'
import { renderApp } from './test/renderApp.jsx'

const { pt } = copy

describe('page files for GitHub Pages', () => {
  it('lists every route in App.jsx, so a direct visit is not a 404', () => {
    const app = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'App.jsx'), 'utf8')
    const routes = [...app.matchAll(/<Route path="\/([^"]+)"/g)].map((match) => match[1])
    expect(routes.length).toBeGreaterThan(5)
    expect([...pagePaths].sort()).toEqual(routes.sort())
  })
})

describe('links from before the move to BrowserRouter', () => {
  it('opens the unsubscribe link of an old newsletter, token included', () => {
    const app = renderApp('/#/unsubscribe?token=abc')
    expect(app.path()).toBe('/unsubscribe?token=abc')
    expect(screen.getByRole('button', { name: pt.unsubscribePage.button })).toBeInTheDocument()
  })

  it('opens the admin approval link, token included', async () => {
    storeSession({ role: 'admin' })
    const api = mockApi({ getAdminApproval: () => ({ status: 'success', email: 'a@example.org', expiresAt: Date.now() }) })
    const app = renderApp('/#/admin/approve?token=xyz')
    expect(app.path()).toBe('/admin/approve?token=xyz')
    expect(await screen.findByText('a@example.org')).toBeInTheDocument()
    expect(api.calls[0].approvalToken).toBe('xyz')
  })

  it('never leaves the site', () => {
    expect(renderApp('/#//evil.example/login').path()).toBe('/evil.example/login')
    expect(renderApp('/#/\\evil.example').path()).toBe('/evil.example')
  })
})

describe('in-page anchors', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/')
    delete Element.prototype.scrollIntoView
  })

  it('scrolls to the section on a direct visit to /#action', () => {
    Element.prototype.scrollIntoView = vi.fn()
    window.history.replaceState(null, '', '/#action')
    renderApp('/#action')

    expect(Element.prototype.scrollIntoView.mock.contexts).toEqual([document.getElementById('action')])
  })
})
