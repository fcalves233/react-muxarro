import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { copy } from '../i18n/copy.jsx'
import { storeSession } from '../test/mockApi.js'
import { renderApp } from '../test/renderApp.jsx'

const broadcastLink = () => screen.queryByRole('link', { name: copy.pt.authPages.broadcast })

describe('admin broadcast link in the header', () => {
  it('shows for an admin, whatever the role casing', () => {
    storeSession({ role: 'Admin' })
    renderApp('/')
    expect(broadcastLink()).toBeInTheDocument()
  })

  it('stays hidden for a regular user', () => {
    storeSession({ role: 'user' })
    renderApp('/')
    expect(broadcastLink()).not.toBeInTheDocument()
  })

  it('stays hidden when the stored admin session has expired', () => {
    storeSession({ role: 'admin', expiresInMs: -1000 })
    renderApp('/')
    expect(broadcastLink()).not.toBeInTheDocument()
  })
})
