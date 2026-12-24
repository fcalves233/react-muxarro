import { render } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import App from '../App.jsx'

let currentLocation = null

function LocationProbe() {
  currentLocation = useLocation()
  return null
}

/** Renders the whole app at `path` (for example '/unsubscribe?token=abc'). */
export function renderApp(path = '/') {
  const result = render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <LocationProbe />
    </MemoryRouter>,
  )
  return {
    ...result,
    /** The current route, e.g. '/admin/approve?token=xyz'. */
    path: () => currentLocation.pathname + currentLocation.search,
  }
}
