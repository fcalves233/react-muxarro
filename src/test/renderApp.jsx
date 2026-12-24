import { render } from '@testing-library/react'
import { useEffect } from 'react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import App from '../App.jsx'

function LocationProbe({ onChange }) {
  const location = useLocation()
  useEffect(() => onChange(location), [location, onChange])
  return null
}

/** Renders the whole app at `path` (for example '/unsubscribe?token=abc'). */
export function renderApp(path = '/') {
  let current = null
  const result = render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <LocationProbe onChange={(location) => { current = location }} />
    </MemoryRouter>,
  )
  return {
    ...result,
    /** The current route, e.g. '/admin/approve?token=xyz'. */
    path: () => current.pathname + current.search,
  }
}
